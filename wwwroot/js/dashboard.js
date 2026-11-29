
// ============================================
// QUEUELESS - ADMIN DASHBOARD
// Lấy dữ liệu thống kê thực tế từ Backend
// ============================================

document.addEventListener("DOMContentLoaded", function () {

    // Hàm hiển thị số liệu lên Dashboard
    function updateStat(elementId, value) {
        const element = document.getElementById(elementId);

        if (element) {
            element.textContent = value.toLocaleString("vi-VN");
        }
    }

    // Hàm hiển thị trạng thái tải dữ liệu
    function updateDescription(elementId, message) {
        const element = document.getElementById(elementId);

        if (element) {
            element.textContent = message;
        }
    }

    // Tải dữ liệu thống kê từ API
    async function loadDashboardStatistics() {
        try {
            // Gọi đồng thời ba API
            const [appointments, services, staff] =
                await Promise.all([
                    apiRequest("/api/appointments"),
                    apiRequest("/api/services"),
                    apiRequest("/api/staff")
                ]);

            // Kiểm tra dữ liệu API trả về
            if (
                !Array.isArray(appointments) ||
                !Array.isArray(services) ||
                !Array.isArray(staff)
            ) {
                throw new Error("Dữ liệu trả về từ máy chủ không hợp lệ.");
            }

            // 1. Tổng số lịch hẹn
            updateStat(
                "totalAppointments",
                appointments.length
            );

            updateDescription(
                "appointmentsDescription",
                "Tổng lịch hẹn trong hệ thống"
            );

            // 2. Tổng số dịch vụ đang hoạt động
            updateStat(
                "totalServices",
                services.length
            );

            updateDescription(
                "servicesDescription",
                "Dịch vụ đang hoạt động"
            );

            // 3. Tổng số nhân viên
            updateStat(
                "totalStaff",
                staff.length
            );

            updateDescription(
                "staffDescription",
                "Nhân viên trong hệ thống"
            );

            // 4. Lịch hẹn đang chờ xác nhận
            const pendingCount = appointments.filter(
                appointment =>
                    appointment.status?.toLowerCase() === "pending"
            ).length;

            updateStat(
                "pendingAppointments",
                pendingCount
            );

            updateDescription(
                "pendingDescription",
                "Đang chờ xác nhận"
            );

        } catch (error) {
            console.error(
                "Không thể tải thống kê Dashboard:",
                error
            );

            // Hiển thị lỗi thay vì giữ số liệu không chính xác
            const statIds = [
                "totalAppointments",
                "totalServices",
                "totalStaff",
                "pendingAppointments"
            ];

            statIds.forEach(id => {
                const element = document.getElementById(id);

                if (element) {
                    element.textContent = "!";
                }
            });

            updateDescription(
                "appointmentsDescription",
                "Không thể tải dữ liệu"
            );

            updateDescription(
                "servicesDescription",
                "Không thể tải dữ liệu"
            );

            updateDescription(
                "staffDescription",
                "Không thể tải dữ liệu"
            );

            updateDescription(
                "pendingDescription",
                "Không thể tải dữ liệu"
            );
        }
    }

    // Chỉ chạy khi đang ở Dashboard Admin
    if (document.querySelector(".dashboard-body")) {
        loadDashboardStatistics();
    }
});
