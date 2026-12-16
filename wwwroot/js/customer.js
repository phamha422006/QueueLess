
/* ============================================
   QUEUELESS - CUSTOMER DASHBOARD
   Quản lý dịch vụ, đặt lịch và lịch hẹn Customer
============================================ */

document.addEventListener("DOMContentLoaded", function () {

    // ========================================
    // 1. KHAI BÁO CÁC ELEMENT
    // ========================================

    const serviceList = document.getElementById("serviceList");
    const serviceSelect = document.getElementById("serviceSelect");
    const bookingDate = document.getElementById("bookingDate");
    const slotSelect = document.getElementById("slotSelect");
    const bookingNotes = document.getElementById("bookingNotes");
    const bookingForm = document.getElementById("bookingForm");

    const findSlotsButton = document.getElementById("findSlotsButton");
    const submitBookingButton = document.getElementById("submitBookingButton");
    const refreshAppointmentsButton =
        document.getElementById("refreshAppointmentsButton");

    const bookingMessage = document.getElementById("bookingMessage");
    const appointmentMessage =
        document.getElementById("appointmentMessage");

    const appointmentList =
        document.getElementById("customerAppointmentList");

    const appointmentCount =
        document.getElementById("appointmentCount");

    // Dữ liệu được tải từ Backend.
    let services = [];
    let appointments = [];
    let availableSlots = [];

    // Lưu thông tin dịch vụ và ngày đã dùng để tìm khung giờ.
    let slotsCriteria = null;

    // Quản lý trạng thái xử lý.
    let isCreatingBooking = false;
    let isLoadingAppointments = false;

    // Ngăn kết quả tìm khung giờ cũ ghi đè kết quả mới.
    let slotSearchVersion = 0;

    // Theo dõi những lịch đang được gửi yêu cầu hủy.
    const cancellingAppointmentIds = new Set();

    // ========================================
    // 2. HÀM DÙNG CHUNG
    // ========================================

    // Chuyển nội dung động thành HTML an toàn.
    function escapeHtml(value) {
        return String(value ?? "").replace(/[&<>"']/g, function (char) {
            const entities = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            };

            return entities[char];
        });
    }

    // Lấy ngày hiện tại theo múi giờ Việt Nam.
    function getVietnamDate() {
        const parts = new Intl.DateTimeFormat("en-CA", {
            timeZone: "Asia/Ho_Chi_Minh",
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
        }).formatToParts(new Date());

        const values = {};

        parts.forEach(part => {
            values[part.type] = part.value;
        });

        return `${values.year}-${values.month}-${values.day}`;
    }

    // Hiển thị ngày giờ theo múi giờ Việt Nam.
    function formatVietnamDateTime(value) {
        if (!value) return "Chưa có thông tin";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return "Không hợp lệ";
        }

        return new Intl.DateTimeFormat("vi-VN", {
            timeZone: "Asia/Ho_Chi_Minh",
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23"
        }).format(date);
    }

    // Hiển thị giờ Việt Nam từ thời điểm UTC.
    // Backend yêu cầu StartAt không có Z hoặc offset.
    function toVietnamLocalDateTime(value) {
        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            throw new Error("Thời gian khung giờ không hợp lệ.");
        }

        const parts = new Intl.DateTimeFormat("en-GB", {
            timeZone: "Asia/Ho_Chi_Minh",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hourCycle: "h23"
        }).formatToParts(date);

        const values = {};

        parts.forEach(part => {
            values[part.type] = part.value;
        });

        return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}:${values.second}`;
    }

    // Hiển thị thông báo.
    function showMessage(element, message, type = "info") {
        element.textContent = message;
        element.className = `customer-message ${type}`;
        element.hidden = false;
    }

    // Ẩn thông báo.
    function hideMessage(element) {
        element.hidden = true;
        element.textContent = "";
        element.className = "customer-message";
    }

    // Chuẩn hóa trạng thái.
    function normalizeStatus(status) {
        return String(status ?? "").toLowerCase();
    }

    // Chuyển trạng thái thành tiếng Việt.
    function getStatusText(status) {
        const statusMap = {
            pending: "Chờ xác nhận",
            confirmed: "Đã xác nhận",
            rejected: "Đã từ chối",
            cancelled: "Đã hủy",
            completed: "Đã hoàn thành"
        };

        return statusMap[normalizeStatus(status)] || "Không xác định";
    }

    // Cập nhật trạng thái nút đặt lịch.
    function updateSubmitButton() {
        const selectedIndex = Number(slotSelect.value);

        const validSelection =
            slotSelect.value !== "" &&
            Number.isInteger(selectedIndex) &&
            selectedIndex >= 0 &&
            selectedIndex < availableSlots.length &&
            slotsCriteria !== null &&
            slotsCriteria.serviceId === serviceSelect.value &&
            slotsCriteria.date === bookingDate.value;

        submitBookingButton.disabled =
            isCreatingBooking || !validSelection;
    }

    // Tính số lượng lịch theo trạng thái.
    function updateStatistics() {
        const countStatus = status =>
            appointments.filter(a =>
                normalizeStatus(a.status) === status
            ).length;

        document.getElementById("totalAppointments").textContent =
            appointments.length;

        document.getElementById("pendingAppointments").textContent =
            countStatus("pending");

        document.getElementById("confirmedAppointments").textContent =
            countStatus("confirmed");

        document.getElementById("completedAppointments").textContent =
            countStatus("completed");
    }

    // ========================================
    // 3. HIỂN THỊ THÔNG TIN CUSTOMER
    // ========================================

    function loadCustomerInformation() {
        try {
            // Lấy thông tin từ phiên đăng nhập của tab hiện tại.
            const userJson = sessionStorage.getItem("queueless_user");

            if (!userJson) return;

            const user = JSON.parse(userJson);
            const fullName = user.fullName || "Khách hàng";

            const initials = fullName
                .trim()
                .split(/\s+/)
                .slice(-2)
                .map(word => word.charAt(0))
                .join("")
                .toUpperCase();

            // Giữ nguyên ID để tương thích với HTML hiện tại.
            document.getElementById("adminName").textContent = fullName;
            document.getElementById("headerAdminName").textContent = fullName;
            document.getElementById("welcomeAdminName").textContent = fullName;

            document.getElementById("customerAvatar").textContent =
                initials || "C";

            document.getElementById("customerHeaderAvatar").textContent =
                initials || "C";

        } catch (error) {
            console.error("Không thể đọc thông tin Customer:", error);
        }
    }

    // ========================================
    // 4. TẢI DANH SÁCH DỊCH VỤ
    // ========================================

    async function loadServices() {
        try {
            services = await apiRequest("/api/services");

            if (!Array.isArray(services)) {
                throw new Error("Danh sách dịch vụ không hợp lệ.");
            }

            renderServices();
            renderServiceOptions();

        } catch (error) {
            console.error("Lỗi tải dịch vụ:", error);

            serviceList.innerHTML = `
                <div class="customer-empty">
                    Không thể tải danh sách dịch vụ.
                    Vui lòng thử tải lại trang.
                </div>
            `;

            showMessage(
                bookingMessage,
                error.message || "Không thể tải dịch vụ.",
                "error"
            );
        }
    }

    // Hiển thị các thẻ dịch vụ.
    function renderServices() {
        if (services.length === 0) {
            serviceList.innerHTML = `
                <div class="customer-empty">
                    Hiện chưa có dịch vụ nào đang hoạt động.
                </div>
            `;
            return;
        }

        serviceList.innerHTML = services.map(service => `
            <article class="customer-service-card">
                <div class="customer-service-icon">✂</div>

                <h3>${escapeHtml(service.name)}</h3>

                <p>
                    ${escapeHtml(
                        service.description || "Dịch vụ tại QueueLess."
                    )}
                </p>

                <span class="customer-service-duration">
                    ${Number(service.durationMinutes)} phút
                </span>
            </article>
        `).join("");
    }

    // Đổ dịch vụ vào danh sách lựa chọn.
    function renderServiceOptions() {
        serviceSelect.innerHTML = `
            <option value="">-- Chọn dịch vụ --</option>

            ${services.map(service => `
                <option value="${Number(service.serviceId)}">
                    ${escapeHtml(service.name)}
                    (${Number(service.durationMinutes)} phút)
                </option>
            `).join("")}
        `;
    }

    // ========================================
    // 5. TÌM KHUNG GIỜ TRỐNG
    // ========================================

    function resetAvailableSlots() {
        // Vô hiệu hóa kết quả tìm kiếm đang chạy.
        slotSearchVersion++;

        availableSlots = [];
        slotsCriteria = null;

        slotSelect.innerHTML = `
            <option value="">-- Hãy tìm khung giờ trước --</option>
        `;

        slotSelect.disabled = true;

        updateSubmitButton();
    }

    async function findAvailableSlots() {
        hideMessage(bookingMessage);

        const serviceId = serviceSelect.value;
        const date = bookingDate.value;

        if (!serviceId) {
            showMessage(
                bookingMessage,
                "Vui lòng chọn dịch vụ.",
                "error"
            );
            return;
        }

        if (!date) {
            showMessage(
                bookingMessage,
                "Vui lòng chọn ngày đặt lịch.",
                "error"
            );
            return;
        }

        if (date < getVietnamDate()) {
            showMessage(
                bookingMessage,
                "Không thể chọn ngày trong quá khứ.",
                "error"
            );
            return;
        }

        resetAvailableSlots();

        // Lưu phiên tìm kiếm hiện tại.
        const currentSearchVersion = slotSearchVersion;

        findSlotsButton.disabled = true;
        findSlotsButton.textContent = "Đang tìm...";

        try {
            const query = new URLSearchParams({
                ServiceId: serviceId,
                Date: date
            });

            const result = await apiRequest(
                `/api/appointments/available-slots?${query.toString()}`
            );

            // Bỏ qua kết quả nếu người dùng đã đổi ngày/dịch vụ.
            if (currentSearchVersion !== slotSearchVersion) {
                return;
            }

            if (!Array.isArray(result)) {
                throw new Error("Dữ liệu khung giờ không hợp lệ.");
            }

            availableSlots = result;

            if (availableSlots.length === 0) {
                slotSelect.innerHTML = `
                    <option value="">
                        Không có khung giờ trống trong ngày này
                    </option>
                `;

                showMessage(
                    bookingMessage,
                    "Không tìm thấy khung giờ phù hợp. Vui lòng chọn ngày khác.",
                    "info"
                );

                return;
            }

            // Mỗi option đại diện cho một nhân viên và một khung giờ.
            slotSelect.innerHTML = `
                <option value="">-- Chọn nhân viên và giờ --</option>

                ${availableSlots.map((slot, index) => `
                    <option value="${index}">
                        ${escapeHtml(slot.staffName)}
                        - ${formatVietnamDateTime(slot.startAt)}
                        đến ${new Intl.DateTimeFormat("vi-VN", {
                            timeZone: "Asia/Ho_Chi_Minh",
                            hour: "2-digit",
                            minute: "2-digit",
                            hourCycle: "h23"
                        }).format(new Date(slot.endAt))}
                    </option>
                `).join("")}
            `;

            slotsCriteria = {
                serviceId: serviceId,
                date: date
            };

            slotSelect.disabled = false;
            updateSubmitButton();

            showMessage(
                bookingMessage,
                `Tìm thấy ${availableSlots.length} khung giờ còn trống.`,
                "success"
            );

        } catch (error) {
            // Chỉ hiển thị lỗi của phiên tìm kiếm hiện tại.
            if (currentSearchVersion === slotSearchVersion) {
                console.error("Lỗi tìm khung giờ:", error);

                showMessage(
                    bookingMessage,
                    error.message || "Không thể tìm khung giờ.",
                    "error"
                );
            }

        } finally {
            findSlotsButton.disabled = false;
            findSlotsButton.textContent = "Tìm khung giờ trống";
        }
    }

    // ========================================
    // 6. ĐẶT LỊCH HẸN
    // ========================================

    async function createAppointment(event) {
        event.preventDefault();

        if (isCreatingBooking) return;

        hideMessage(bookingMessage);

        const serviceId = Number(serviceSelect.value);
        const selectedIndex = Number(slotSelect.value);

        if (!serviceId) {
            showMessage(
                bookingMessage,
                "Vui lòng chọn dịch vụ.",
                "error"
            );
            return;
        }

        if (!bookingDate.value) {
            showMessage(
                bookingMessage,
                "Vui lòng chọn ngày đặt lịch.",
                "error"
            );
            return;
        }

        // Kiểm tra khung giờ có thuộc lần tìm kiếm hiện tại không.
        if (
            slotSelect.value === "" ||
            !Number.isInteger(selectedIndex) ||
            !availableSlots[selectedIndex] ||
            !slotsCriteria ||
            slotsCriteria.serviceId !== serviceSelect.value ||
            slotsCriteria.date !== bookingDate.value
        ) {
            showMessage(
                bookingMessage,
                "Khung giờ không còn hợp lệ. Vui lòng tìm lại khung giờ.",
                "error"
            );

            resetAvailableSlots();
            return;
        }

        const selectedSlot = availableSlots[selectedIndex];

        let vietnamStartAt;

        try {
            vietnamStartAt = toVietnamLocalDateTime(selectedSlot.startAt);
        } catch (error) {
            showMessage(
                bookingMessage,
                error.message,
                "error"
            );
            return;
        }

        const requestData = {
            serviceId: serviceId,
            staffId: Number(selectedSlot.staffId),
            startAt: vietnamStartAt,
            notes: bookingNotes.value.trim() || null
        };

        isCreatingBooking = true;
        updateSubmitButton();

        submitBookingButton.textContent = "Đang đặt lịch...";

        try {
            const result = await apiRequest("/api/appointments", {
                method: "POST",
                body: JSON.stringify(requestData)
            });

            showMessage(
                bookingMessage,
                result.message ||
                "Đặt lịch thành công. Vui lòng chờ xác nhận.",
                "success"
            );

            // Xóa ghi chú và khung giờ sau khi đặt thành công.
            bookingNotes.value = "";
            resetAvailableSlots();

            // Tải lại lịch cá nhân để cập nhật số liệu.
            await loadMyAppointments();

            // Chuyển đến danh sách lịch hẹn.
            document.getElementById("appointments").scrollIntoView({
                behavior: "smooth"
            });

        } catch (error) {
            console.error("Lỗi đặt lịch:", error);

            showMessage(
                bookingMessage,
                error.message || "Không thể đặt lịch.",
                "error"
            );

        } finally {
            isCreatingBooking = false;
            updateSubmitButton();

            submitBookingButton.textContent = "Xác nhận đặt lịch";
        }
    }

    // ========================================
    // 7. TẢI LỊCH HẸN CỦA CUSTOMER
    // ========================================

    async function loadMyAppointments() {
        if (isLoadingAppointments) return;

        isLoadingAppointments = true;
        refreshAppointmentsButton.disabled = true;

        appointmentList.innerHTML = `
            <tr>
                <td colspan="6" class="customer-empty">
                    Đang tải lịch hẹn...
                </td>
            </tr>
        `;

        try {
            // API chỉ trả về lịch của Customer đang đăng nhập.
            const result = await apiRequest("/api/appointments/my");

            if (!Array.isArray(result)) {
                throw new Error("Dữ liệu lịch hẹn không hợp lệ.");
            }

            appointments = result;

            hideMessage(appointmentMessage);

            updateStatistics();
            renderAppointments();

        } catch (error) {
            console.error("Lỗi tải lịch hẹn:", error);

            // Không giữ số liệu cũ khi không tải được dữ liệu mới.
            appointments = [];

            updateStatistics();
            appointmentCount.textContent = "Không thể tải dữ liệu";

            appointmentList.innerHTML = `
                <tr>
                    <td colspan="6" class="customer-empty">
                        Không thể tải lịch hẹn. Vui lòng thử lại.
                    </td>
                </tr>
            `;

            showMessage(
                appointmentMessage,
                error.message || "Không thể tải lịch hẹn.",
                "error"
            );

        } finally {
            isLoadingAppointments = false;
            refreshAppointmentsButton.disabled = false;
        }
    }

    // ========================================
    // 8. HIỂN THỊ DANH SÁCH LỊCH HẸN
    // ========================================

    function renderAppointments() {
        if (appointments.length === 0) {
            appointmentList.innerHTML = `
                <tr>
                    <td colspan="6" class="customer-empty">
                        Bạn chưa có lịch hẹn nào.
                    </td>
                </tr>
            `;

            appointmentCount.textContent = "0 lịch hẹn";
            return;
        }

        appointmentList.innerHTML = appointments.map(appointment => {

            const status = normalizeStatus(appointment.status);

            const canCancel = status === "pending";

            return `
                <tr>
                    <td>
                        <strong>#${Number(appointment.appointmentId)}</strong>
                    </td>

                    <td>
                        ${escapeHtml(appointment.serviceName)}
                    </td>

                    <td>
                        ${escapeHtml(appointment.staffName || "Chưa phân công")}
                    </td>

                    <td>
                        ${formatVietnamDateTime(appointment.startAt)}
                    </td>

                    <td>
                        <span class="customer-status ${escapeHtml(status)}">
                            ${escapeHtml(getStatusText(appointment.status))}
                        </span>
                    </td>

                    <td>
                        ${canCancel
                            ? `
                                <button type="button"
                                        class="customer-cancel-button"
                                        data-appointment-id="${Number(appointment.appointmentId)}">
                                    Hủy lịch
                                </button>
                            `
                            : `<span>—</span>`
                        }
                    </td>
                </tr>
            `;
        }).join("");

        appointmentCount.textContent =
            `${appointments.length} lịch hẹn`;
    }

    // ========================================
    // 9. HỦY LỊCH HẸN
    // ========================================

    async function cancelAppointment(appointmentId, button) {
        const id = Number(appointmentId);

        if (!Number.isInteger(id) || id <= 0) return;

        // Ngăn gửi nhiều yêu cầu hủy cùng một lịch.
        if (cancellingAppointmentIds.has(id)) return;

        const appointment = appointments.find(a =>
            Number(a.appointmentId) === id
        );

        if (!appointment) {
            showMessage(
                appointmentMessage,
                "Không tìm thấy lịch hẹn.",
                "error"
            );
            return;
        }

        if (normalizeStatus(appointment.status) !== "pending") {
            showMessage(
                appointmentMessage,
                "Chỉ được hủy lịch đang chờ xác nhận.",
                "error"
            );
            return;
        }

        const confirmed = window.confirm(
            `Bạn có chắc chắn muốn hủy lịch hẹn #${id}?`
        );

        if (!confirmed) return;

        cancellingAppointmentIds.add(id);

        if (button) {
            button.disabled = true;
            button.textContent = "Đang hủy...";
        }

        try {
            const result = await apiRequest(
                `/api/appointments/${id}/status`,
                {
                    method: "PATCH",
                    body: JSON.stringify({
                        status: "Cancelled"
                    })
                }
            );

            showMessage(
                appointmentMessage,
                result.message || "Hủy lịch thành công.",
                "success"
            );

            await loadMyAppointments();

        } catch (error) {
            console.error("Lỗi hủy lịch:", error);

            showMessage(
                appointmentMessage,
                error.message || "Không thể hủy lịch.",
                "error"
            );

            if (button) {
                button.disabled = false;
                button.textContent = "Hủy lịch";
            }

        } finally {
            cancellingAppointmentIds.delete(id);
        }
    }

    // ========================================
    // 10. GẮN SỰ KIỆN
    // ========================================

    // Tìm khung giờ.
    findSlotsButton.addEventListener("click", findAvailableSlots);

    // Đặt lịch.
    bookingForm.addEventListener("submit", createAppointment);

    // Khi đổi dịch vụ, phải tìm khung giờ lại.
    serviceSelect.addEventListener("change", function () {
        resetAvailableSlots();
        hideMessage(bookingMessage);
    });

    // Khi đổi ngày, phải tìm khung giờ lại.
    bookingDate.addEventListener("change", function () {
        resetAvailableSlots();
        hideMessage(bookingMessage);
    });

    // Chỉ bật nút đặt lịch khi đã chọn khung giờ hợp lệ.
    slotSelect.addEventListener("change", updateSubmitButton);

    // Hủy lịch bằng event delegation.
    appointmentList.addEventListener("click", function (event) {
        const button = event.target.closest(
            ".customer-cancel-button"
        );

        if (!button) return;

        const appointmentId = button.dataset.appointmentId;

        cancelAppointment(appointmentId, button);
    });

    // Tải lại lịch hẹn.
    refreshAppointmentsButton.addEventListener("click", function () {
        hideMessage(appointmentMessage);
        loadMyAppointments();
    });

    // ========================================
    // 11. KHỞI TẠO DASHBOARD
    // ========================================

    // Không cho chọn ngày trong quá khứ.
    bookingDate.min = getVietnamDate();

    // Hiển thị thông tin tài khoản.
    loadCustomerInformation();

    // Tải dữ liệu ban đầu.
    loadServices();
    loadMyAppointments();

});
