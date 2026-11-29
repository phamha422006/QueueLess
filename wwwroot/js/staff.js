
/* ============================================
   QUEUELESS - STAFF DASHBOARD
   Quản lý lịch hẹn và lịch làm việc nhân viên
============================================ */

document.addEventListener("DOMContentLoaded", function () {

    // ========================================
    // 1. KHAI BÁO CÁC ELEMENT
    // ========================================

    const appointmentsTableBody =
        document.getElementById("appointmentsTableBody");

    const schedulesContainer =
        document.getElementById("schedulesContainer");

    const appointmentMessage =
        document.getElementById("appointmentMessage");

    const scheduleMessage =
        document.getElementById("scheduleMessage");

    // Lưu dữ liệu lịch hẹn sau khi lấy từ API.
    let appointments = [];

    // ========================================
    // 2. HÀM HIỂN THỊ THÔNG BÁO
    // ========================================

    function showMessage(element, message, type) {
        element.textContent = message;
        element.className = "message " + type;

        // Tự ẩn thông báo sau 4 giây.
        setTimeout(function () {
            element.textContent = "";
            element.className = "message";
        }, 4000);
    }

    // ========================================
    // 3. CHUYỂN ĐỔI NGÀY GIỜ UTC SANG GIỜ VIỆT NAM
    // ========================================

    function formatDateTime(dateValue) {
        if (!dateValue) return "Chưa có dữ liệu";

        return new Intl.DateTimeFormat("vi-VN", {
            timeZone: "Asia/Ho_Chi_Minh",
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false
        }).format(new Date(dateValue));
    }

    // ========================================
    // 4. CHUYỂN ĐỔI TRẠNG THÁI
    // ========================================

    function getStatusText(status) {
        const statusMap = {
            Pending: "Chờ xác nhận",
            Confirmed: "Đã xác nhận",
            Rejected: "Đã từ chối",
            Cancelled: "Đã hủy",
            Completed: "Hoàn thành"
        };

        return statusMap[status] || status;
    }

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

    // ========================================
    // 5. CẬP NHẬT THỐNG KÊ
    // ========================================

    function updateStatistics() {
        document.getElementById("totalAppointments").textContent =
            appointments.length;

        document.getElementById("pendingAppointments").textContent =
            appointments.filter(a => a.status === "Pending").length;

        document.getElementById("confirmedAppointments").textContent =
            appointments.filter(a => a.status === "Confirmed").length;

        document.getElementById("rejectedAppointments").textContent =
            appointments.filter(a => a.status === "Rejected").length;
    }

    // ========================================
    // 6. HIỂN THỊ DANH SÁCH LỊCH HẸN
    // ========================================

    function renderAppointments() {

        if (!appointments || appointments.length === 0) {
            appointmentsTableBody.innerHTML = `
                <tr>
                    <td colspan="6" class="empty-cell">
                        Bạn chưa có lịch hẹn nào được phân công.
                    </td>
                </tr>
            `;
            return;
        }

        appointmentsTableBody.innerHTML = appointments.map(function (a) {

            // Chỉ cho thao tác khi lịch đang Pending.
            let actionHTML = `
                <span class="action-disabled">Không có thao tác</span>
            `;

            if (a.status === "Pending") {
                actionHTML = `
                    <div class="action-group">
                        <button
                            class="action-button confirm-button"
                            data-id="${a.appointmentId}"
                            data-status="Confirmed">
                            Xác nhận
                        </button>

                        <button
                            class="action-button reject-button"
                            data-id="${a.appointmentId}"
                            data-status="Rejected">
                            Từ chối
                        </button>
                    </div>
                `;
            }

            return `
                <tr>
                    <td>#${a.appointmentId}</td>

                    <td>
                        ${escapeHTML(a.customerName || "Khách hàng")}
                    </td>

                    <td>
                        ${escapeHTML(a.serviceName || "Dịch vụ")}
                    </td>

                    <td>
                        ${formatDateTime(a.startAt)}
                        <br>
                        <small>đến ${formatDateTime(a.endAt)}</small>
                    </td>

                    <td>
                        <span class="status ${getStatusClass(a.status)}">
                            ${getStatusText(a.status)}
                        </span>
                    </td>

                    <td>${actionHTML}</td>
                </tr>
            `;

        }).join("");
    }

    // ========================================
    // 7. TRÁNH HIỂN THỊ HTML TỪ DỮ LIỆU API
    // ========================================

    function escapeHTML(value) {
        return String(value).replace(/[&<>"']/g, function (char) {
            const entities = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            };

            return entities[char];
        });
    }

    // ========================================
    // 8. LẤY DANH SÁCH LỊCH HẸN
    // GET: api/appointments
    // Backend tự lọc theo StaffId trong JWT.
    // ========================================

    async function loadAppointments() {
        appointmentsTableBody.innerHTML = `
            <tr>
                <td colspan="6" class="empty-cell">
                    Đang tải dữ liệu...
                </td>
            </tr>
        `;

        try {
            appointments = await apiRequest("/api/appointments");

            updateStatistics();
            renderAppointments();

        } catch (error) {
            appointmentsTableBody.innerHTML = `
                <tr>
                    <td colspan="6" class="empty-cell">
                        Không thể tải danh sách lịch hẹn.
                    </td>
                </tr>
            `;

            showMessage(
                appointmentMessage,
                error.message || "Có lỗi khi tải lịch hẹn.",
                "error"
            );
        }
    }

    // ========================================
    // 9. XÁC NHẬN HOẶC TỪ CHỐI LỊCH HẸN
    // PATCH: api/appointments/{id}/status
    // ========================================

    appointmentsTableBody.addEventListener("click", async function (event) {

        const button = event.target.closest("button[data-id]");

        if (!button) return;

        const appointmentId = button.dataset.id;
        const newStatus = button.dataset.status;

        const actionName =
            newStatus === "Confirmed" ? "xác nhận" : "từ chối";

        const isConfirmed = window.confirm(
            `Bạn có chắc chắn muốn ${actionName} lịch hẹn #${appointmentId}?`
        );

        if (!isConfirmed) return;

        button.disabled = true;

        try {
            const result = await apiRequest(
                `/api/appointments/${appointmentId}/status`,
                {
                    method: "PATCH",
                    body: JSON.stringify({
                        status: newStatus
                    })
                }
            );

            showMessage(
                appointmentMessage,
                result.message || "Cập nhật lịch hẹn thành công.",
                "success"
            );

            // Tải lại dữ liệu để cập nhật trạng thái.
            await loadAppointments();

        } catch (error) {
            button.disabled = false;

            showMessage(
                appointmentMessage,
                error.message || "Không thể cập nhật lịch hẹn.",
                "error"
            );
        }
    });

    // ========================================
    // 10. CHUYỂN ĐỔI THỨ TRONG TUẦN
    // Backend: 0 = Chủ nhật, 1 = Thứ hai...
    // ========================================

    function getDayName(day) {
        const days = [
            "Chủ nhật",
            "Thứ hai",
            "Thứ ba",
            "Thứ tư",
            "Thứ năm",
            "Thứ sáu",
            "Thứ bảy"
        ];

        return days[day] || "Không xác định";
    }

    // ========================================
    // 11. LẤY LỊCH LÀM VIỆC CÁ NHÂN
    // GET: api/staff-schedules
    // Backend tự lọc theo StaffId trong JWT.
    // ========================================

    async function loadSchedules() {

        schedulesContainer.innerHTML = `
            <p class="empty-cell">Đang tải lịch làm việc...</p>
        `;

        try {
            const schedules = await apiRequest("/api/staff-schedules");

            renderSchedules(schedules);

        } catch (error) {
            schedulesContainer.innerHTML = `
                <p class="empty-cell">
                    Không thể tải lịch làm việc.
                </p>
            `;

            showMessage(
                scheduleMessage,
                error.message || "Có lỗi khi tải lịch làm việc.",
                "error"
            );
        }
    }

    // ========================================
    // 12. HIỂN THỊ LỊCH LÀM VIỆC
    // ========================================

    function renderSchedules(schedules) {

        if (!schedules || schedules.length === 0) {
            schedulesContainer.innerHTML = `
                <p class="empty-cell">
                    Bạn chưa được phân công lịch làm việc.
                </p>
            `;
            return;
        }

        schedulesContainer.innerHTML = schedules.map(function (s) {

            // Chỉ hiển thị giờ, không chuyển đổi timezone.
            // StartTime và EndTime là giờ làm việc Việt Nam.
            const startTime = String(s.startTime).substring(0, 5);
            const endTime = String(s.endTime).substring(0, 5);

            const statusHTML = s.isActive
                ? `<span class="schedule-active">Đang hoạt động</span>`
                : `<span class="schedule-inactive">Đã vô hiệu hóa</span>`;

            return `
                <div class="schedule-card">
                    <h3>${getDayName(s.dayOfWeek)}</h3>

                    <p class="schedule-time">
                        ◷ ${startTime} - ${endTime}
                    </p>

                    ${statusHTML}
                </div>
            `;

        }).join("");
    }

    // ========================================
    // 13. NÚT LÀM MỚI
    // ========================================

    document.getElementById("refreshAppointments")
        .addEventListener("click", loadAppointments);

    document.getElementById("refreshSchedules")
        .addEventListener("click", loadSchedules);

    // ========================================
    // 14. KHỞI TẠO DASHBOARD
    // ========================================

    loadAppointments();
    loadSchedules();

});
