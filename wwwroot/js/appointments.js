
// ============================================
// QUEUELESS - ADMIN APPOINTMENTS
// Quản lý danh sách và trạng thái lịch hẹn
// ============================================

document.addEventListener("DOMContentLoaded", function () {

    // ========================================
    // 1. KHAI BÁO DỮ LIỆU VÀ PHẦN TỬ HTML
    // ========================================

    // Danh sách lịch hẹn lấy từ Backend
    let appointments = [];

    // Các phần tử HTML được sử dụng
    const tableBody = document.getElementById("appointmentTableBody");
    const searchInput = document.getElementById("searchInput");
    const statusFilter = document.getElementById("statusFilter");
    const refreshButton = document.getElementById("refreshButton");
    const pageMessage = document.getElementById("pageMessage");
    const resultCount = document.getElementById("resultCount");

    // Kiểm tra các phần tử HTML cần thiết
    if (
        !tableBody ||
        !searchInput ||
        !statusFilter ||
        !refreshButton ||
        !pageMessage ||
        !resultCount
    ) {
        console.error("Không tìm thấy các phần tử HTML cần thiết.");
        return;
    }

    // ========================================
    // 2. CÁC HÀM XỬ LÝ HIỂN THỊ
    // ========================================

    // Chuyển trạng thái tiếng Anh sang tiếng Việt
    function getStatusText(status) {

        const statusMap = {
            Pending: "Chờ xác nhận",
            Confirmed: "Đã xác nhận",
            Rejected: "Đã từ chối",
            Cancelled: "Đã hủy",
            Completed: "Đã hoàn thành"
        };

        return statusMap[status] || status;
    }

    // Chuyển trạng thái thành class CSS
    function getStatusClass(status) {

        const statusMap = {
            Pending: "status-pending",
            Confirmed: "status-confirmed",
            Rejected: "status-rejected",
            Cancelled: "status-cancelled",
            Completed: "status-completed"
        };

        return statusMap[status] || "";
    }

    // Chuyển thời gian UTC từ API sang giờ Việt Nam
    function formatVietnamDateTime(dateValue) {

        if (!dateValue) {
            return "—";
        }

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) {
            return "—";
        }

        return new Intl.DateTimeFormat("vi-VN", {
            timeZone: "Asia/Ho_Chi_Minh",
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false
        }).format(date);
    }

    // Chuyển dữ liệu thành chuỗi an toàn khi đưa vào HTML
    function escapeHtml(value) {

        return String(value ?? "").replace(/[&<>"']/g, function (character) {

            const entities = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            };

            return entities[character];
        });
    }

    // Hiển thị thông báo trên trang
    function showMessage(message, type = "success") {

        pageMessage.textContent = message;
        pageMessage.className = `appointment-message ${type}`;
        pageMessage.style.display = "block";
    }

    // Ẩn thông báo
    function hideMessage() {

        pageMessage.textContent = "";
        pageMessage.className = "appointment-message";
        pageMessage.style.display = "none";
    }

    // ========================================
    // 3. QUY TẮC CHUYỂN TRẠNG THÁI
    // ========================================

    // Xác định các trạng thái Admin được phép chuyển tới
    function getAvailableTransitions(currentStatus) {

        const transitions = {
            Pending: [
                "Confirmed",
                "Rejected",
                "Cancelled"
            ],

            Confirmed: [
                "Completed",
                "Cancelled"
            ],

            Rejected: [],
            Cancelled: [],
            Completed: []
        };

        return transitions[currentStatus] || [];
    }

    // ========================================
    // 4. CẬP NHẬT THỐNG KÊ
    // ========================================

    function updateSummary() {

        const totalElement =
            document.getElementById("summaryTotal");

        const pendingElement =
            document.getElementById("summaryPending");

        const confirmedElement =
            document.getElementById("summaryConfirmed");

        const completedElement =
            document.getElementById("summaryCompleted");

        // Tổng số lịch hẹn
        if (totalElement) {
            totalElement.textContent = appointments.length;
        }

        // Số lịch đang chờ xác nhận
        if (pendingElement) {
            pendingElement.textContent =
                appointments.filter(
                    a => a.status === "Pending"
                ).length;
        }

        // Số lịch đã xác nhận
        if (confirmedElement) {
            confirmedElement.textContent =
                appointments.filter(
                    a => a.status === "Confirmed"
                ).length;
        }

        // Số lịch đã hoàn thành
        if (completedElement) {
            completedElement.textContent =
                appointments.filter(
                    a => a.status === "Completed"
                ).length;
        }
    }

    // ========================================
    // 5. TẠO KHU VỰC CẬP NHẬT TRẠNG THÁI
    // ========================================

    function createStatusAction(appointment) {

        const availableStatuses =
            getAvailableTransitions(appointment.status);

        // Không còn trạng thái hợp lệ để chuyển
        if (availableStatuses.length === 0) {

            return `
                <span class="no-action">
                    Không khả dụng
                </span>
            `;
        }

        // Tạo các lựa chọn trạng thái
        const options = availableStatuses.map(status => {

            return `
                <option value="${status}">
                    ${getStatusText(status)}
                </option>
            `;

        }).join("");

        return `
            <div class="status-action">

                <select
                    class="status-select"
                    data-appointment-id="${appointment.appointmentId}"
                    aria-label="Chọn trạng thái mới"
                >

                    <option value="">
                        Chọn trạng thái
                    </option>

                    ${options}

                </select>

                <button
                    type="button"
                    class="status-update-button"
                    data-appointment-id="${appointment.appointmentId}"
                >
                    Lưu
                </button>

            </div>
        `;
    }

    // ========================================
    // 6. HIỂN THỊ DANH SÁCH LỊCH HẸN
    // ========================================

    function renderAppointments() {

        // Lấy từ khóa tìm kiếm
        const keyword =
            searchInput.value.trim().toLowerCase();

        // Lấy trạng thái được chọn
        const selectedStatus =
            statusFilter.value;

        // Lọc danh sách lịch hẹn
        const filteredAppointments =
            appointments.filter(appointment => {

                // Các thông tin được phép tìm kiếm
                const searchableText = [
                    appointment.appointmentId,
                    appointment.customerName,
                    appointment.serviceName,
                    appointment.staffName || ""
                ].join(" ").toLowerCase();

                // Kiểm tra từ khóa
                const matchesKeyword =
                    searchableText.includes(keyword);

                // Kiểm tra trạng thái
                const matchesStatus =
                    selectedStatus === "All" ||
                    appointment.status === selectedStatus;

                return matchesKeyword && matchesStatus;
            });

        // Không có kết quả
        if (filteredAppointments.length === 0) {

            tableBody.innerHTML = `
                <tr>
                    <td colspan="7" class="table-empty">
                        Không tìm thấy lịch hẹn phù hợp.
                    </td>
                </tr>
            `;

            resultCount.textContent =
                "Không có lịch hẹn phù hợp.";

            return;
        }

        // Tạo các dòng dữ liệu trong bảng
        tableBody.innerHTML =
            filteredAppointments.map(appointment => {

                const statusClass =
                    getStatusClass(appointment.status);

                const statusText =
                    getStatusText(appointment.status);

                return `
                    <tr>

                        <!-- Mã lịch hẹn -->
                        <td>
                            <strong>
                                #${appointment.appointmentId}
                            </strong>
                        </td>

                        <!-- Khách hàng -->
                        <td>
                            <div class="table-primary">
                                ${escapeHtml(appointment.customerName)}
                            </div>

                            <div class="table-secondary">
                                ID: ${appointment.customerId}
                            </div>
                        </td>

                        <!-- Dịch vụ -->
                        <td>
                            <div class="table-primary">
                                ${escapeHtml(appointment.serviceName)}
                            </div>

                            <div class="table-secondary">
                                ID: ${appointment.serviceId}
                            </div>
                        </td>

                        <!-- Nhân viên -->
                        <td>
                            <div class="table-primary">
                                ${escapeHtml(
                                    appointment.staffName || "Chưa phân công"
                                )}
                            </div>

                            <div class="table-secondary">
                                ${appointment.staffId ?? "—"}
                            </div>
                        </td>

                        <!-- Thời gian -->
                        <td>
                            <div class="table-primary">
                                ${formatVietnamDateTime(appointment.startAt)}
                            </div>

                            <div class="table-secondary">
                                đến ${formatVietnamDateTime(appointment.endAt)}
                            </div>
                        </td>

                        <!-- Trạng thái -->
                        <td>
                            <span class="appointment-status ${statusClass}">
                                ${escapeHtml(statusText)}
                            </span>
                        </td>

                        <!-- Cập nhật trạng thái -->
                        <td>
                            ${createStatusAction(appointment)}
                        </td>

                    </tr>
                `;

            }).join("");

        // Cập nhật số lượng kết quả
        resultCount.textContent =
            `Hiển thị ${filteredAppointments.length} / ${appointments.length} lịch hẹn`;
    }

    // ========================================
    // 7. TẢI DANH SÁCH LỊCH HẸN TỪ BACKEND
    // ========================================

    async function loadAppointments() {

        hideMessage();

        // Khóa nút làm mới trong lúc tải dữ liệu
        refreshButton.disabled = true;
        refreshButton.textContent = "Đang tải...";

        tableBody.innerHTML = `
            <tr>
                <td colspan="7" class="table-empty">
                    Đang tải danh sách lịch hẹn...
                </td>
            </tr>
        `;

        try {

            // Gọi API lấy danh sách lịch hẹn
            const data = await apiRequest(
                "/api/appointments"
            );

            // Kiểm tra dữ liệu Backend trả về
            if (!Array.isArray(data)) {
                throw new Error(
                    "Dữ liệu lịch hẹn không hợp lệ."
                );
            }

            // Lưu dữ liệu vào biến appointments
            appointments = data;

            // Cập nhật thống kê
            updateSummary();

            // Hiển thị danh sách
            renderAppointments();

        } catch (error) {

            console.error(
                "Lỗi tải lịch hẹn:",
                error
            );

            appointments = [];

            updateSummary();

            tableBody.innerHTML = `
                <tr>
                    <td colspan="7" class="table-empty">
                        Không thể tải danh sách lịch hẹn.
                    </td>
                </tr>
            `;

            resultCount.textContent =
                "Tải dữ liệu thất bại.";

            showMessage(
                error.message ||
                "Không thể kết nối đến máy chủ.",
                "error"
            );

        } finally {

            // Mở lại nút làm mới
            refreshButton.disabled = false;
            refreshButton.textContent = "↻ Làm mới";
        }
    }

    // ========================================
    // 8. CẬP NHẬT TRẠNG THÁI LỊCH HẸN
    // ========================================

    async function updateAppointmentStatus(
        appointmentId,
        newStatus,
        button
    ) {

        // Kiểm tra người dùng đã chọn trạng thái chưa
        if (!newStatus) {

            showMessage(
                "Vui lòng chọn trạng thái mới.",
                "error"
            );

            return;
        }

        // Tìm lịch hẹn cần cập nhật
        const appointment = appointments.find(
            a => a.appointmentId === appointmentId
        );

        if (!appointment) {

            showMessage(
                "Không tìm thấy lịch hẹn.",
                "error"
            );

            return;
        }

        // Kiểm tra trạng thái mới có hợp lệ không
        const availableStatuses =
            getAvailableTransitions(appointment.status);

        if (!availableStatuses.includes(newStatus)) {

            showMessage(
                "Không thể chuyển lịch hẹn sang trạng thái này.",
                "error"
            );

            return;
        }

        // Yêu cầu xác nhận trước khi cập nhật
        const confirmed = window.confirm(
            `Bạn có chắc muốn chuyển lịch #${appointmentId} sang "${getStatusText(newStatus)}"?`
        );

        if (!confirmed) {
            return;
        }

        // Khóa nút trong lúc gửi request
        button.disabled = true;
        button.textContent = "Đang lưu...";

        try {

            // Gửi PATCH request đến Backend
            // Body khớp với UpdateAppointmentStatusDto
            const result = await apiRequest(
                `/api/appointments/${appointmentId}/status`,
                {
                    method: "PATCH",

                    body: JSON.stringify({
                        status: newStatus
                    })
                }
            );

            // Tải lại dữ liệu để đồng bộ với Backend
            await loadAppointments();

            // Hiển thị thông báo thành công
            showMessage(
                result.message ||
                "Cập nhật trạng thái lịch hẹn thành công."
            );

        } catch (error) {

            console.error(
                "Lỗi cập nhật trạng thái:",
                error
            );

            showMessage(
                error.message ||
                "Không thể cập nhật trạng thái lịch hẹn.",
                "error"
            );

            // Mở lại nút nếu cập nhật thất bại
            button.disabled = false;
            button.textContent = "Lưu";
        }
    }

    // ========================================
    // 9. XỬ LÝ SỰ KIỆN TÌM KIẾM
    // ========================================

    searchInput.addEventListener(
        "input",
        function () {

            // Hiển thị lại bảng theo từ khóa mới
            renderAppointments();
        }
    );

    // ========================================
    // 10. XỬ LÝ SỰ KIỆN LỌC TRẠNG THÁI
    // ========================================

    statusFilter.addEventListener(
        "change",
        function () {

            // Hiển thị lại bảng theo trạng thái được chọn
            renderAppointments();
        }
    );

    // ========================================
    // 11. XỬ LÝ NÚT LÀM MỚI
    // ========================================

    refreshButton.addEventListener(
        "click",
        function () {

            // Tải lại dữ liệu từ Backend
            loadAppointments();
        }
    );

    // ========================================
    // 12. XỬ LÝ NÚT CẬP NHẬT TRẠNG THÁI
    // ========================================

    // Sử dụng Event Delegation vì các nút được tạo động
    tableBody.addEventListener(
        "click",
        function (event) {

            // Xác định nút Lưu được nhấn
            const button = event.target.closest(
                ".status-update-button"
            );

            if (!button) {
                return;
            }

            // Lấy ID lịch hẹn
            const appointmentId =
                Number(button.dataset.appointmentId);

            // Tìm select tương ứng
            const select = tableBody.querySelector(
                `.status-select[data-appointment-id="${appointmentId}"]`
            );

            if (!select) {
                return;
            }

            // Lấy trạng thái mới
            const newStatus = select.value;

            // Thực hiện cập nhật
            updateAppointmentStatus(
                appointmentId,
                newStatus,
                button
            );
        }
    );

    // ========================================
    // 13. KHỞI TẠO TRANG
    // ========================================

    // Tự động tải danh sách khi Admin mở trang
    loadAppointments();

});
