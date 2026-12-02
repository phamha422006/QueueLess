
// ============================================
// QUEUELESS - AUTHENTICATION
// Xử lý đăng nhập, đăng xuất và bảo vệ Dashboard
// ============================================

document.addEventListener("DOMContentLoaded", function () {

    // Chuyển người dùng đến Dashboard theo vai trò
    function redirectByRole(roles) {
        if (roles.includes("Admin")) {
            window.location.href = "/pages/admin/dashboard.html";
        } else if (roles.includes("Staff")) {
            window.location.href = "/pages/staff/dashboard.html";
        } else if (roles.includes("Customer")) {
            window.location.href = "/pages/customer/dashboard.html";
        } else {
            throw new Error("Tài khoản chưa được cấp vai trò hợp lệ.");
        }
    }

    // Đăng xuất khỏi tab hiện tại
    function logout() {
        // Chỉ xóa phiên đăng nhập của tab hiện tại
        sessionStorage.removeItem("queueless_token");
        sessionStorage.removeItem("queueless_user");

        window.location.replace("/login.html");
    }

    // ========================================
    // 1. XỬ LÝ ĐĂNG NHẬP
    // ========================================

    const loginForm = document.getElementById("loginForm");

    if (loginForm) {
        const loginMessage = document.getElementById("loginMessage");
        const loginButton = document.getElementById("loginButton");

        loginForm.addEventListener("submit", async function (event) {
            event.preventDefault();

            const email = document.getElementById("email").value.trim();
            const password = document.getElementById("password").value;

            loginMessage.textContent = "";
            loginMessage.className = "form-message";

            loginButton.disabled = true;
            loginButton.textContent = "Đang đăng nhập...";

            try {
                // Gọi API đăng nhập
                const result = await apiRequest("/api/auth/login", {
                    method: "POST",
                    body: JSON.stringify({
                        email: email,
                        password: password
                    })
                });

                // Lưu JWT Token riêng cho tab hiện tại
                sessionStorage.setItem("queueless_token", result.token);

                // Lưu thông tin người dùng riêng cho tab hiện tại
                const user = {
                    userId: result.userId,
                    fullName: result.fullName,
                    email: result.email,
                    roles: result.roles
                };

                sessionStorage.setItem(
                    "queueless_user",
                    JSON.stringify(user)
                );

                // Chuyển trang theo vai trò
                redirectByRole(result.roles);

            } catch (error) {
                // Hiển thị lỗi nếu đăng nhập thất bại
                loginMessage.textContent =
                    error.message || "Đăng nhập không thành công.";

                loginMessage.className = "form-message error";

                loginButton.disabled = false;
                loginButton.innerHTML = 'Đăng nhập <span>→</span>';
            }
        });
    }

    // ========================================
    // 2. BẢO VỆ CÁC TRANG DASHBOARD
    // ========================================

    const dashboardBody = document.querySelector(".dashboard-body");

    if (dashboardBody) {

        // Kiểm tra phiên đăng nhập của tab hiện tại
        const token = sessionStorage.getItem("queueless_token");
        const userData = sessionStorage.getItem("queueless_user");

        // Nếu chưa đăng nhập thì quay về Login
        if (!token || !userData) {
            window.location.replace("/login.html");
            return;
        }

        try {
            const user = JSON.parse(userData);
            const roles = user.roles || [];

            const path = window.location.pathname.toLowerCase();

            let requiredRole = "";

            if (path.includes("/admin/")) {
                requiredRole = "Admin";
            } else if (path.includes("/staff/")) {
                requiredRole = "Staff";
            } else if (path.includes("/customer/")) {
                requiredRole = "Customer";
            }

            // Kiểm tra người dùng có đúng vai trò của trang không
            if (!requiredRole || !roles.includes(requiredRole)) {
                window.location.replace("/login.html");
                return;
            }

            // Hiển thị tên người dùng
            const adminName = document.getElementById("adminName");
            const headerAdminName = document.getElementById("headerAdminName");
            const welcomeAdminName = document.getElementById("welcomeAdminName");

            if (adminName) {
                adminName.textContent = user.fullName;
            }

            if (headerAdminName) {
                headerAdminName.textContent = user.fullName;
            }

            if (welcomeAdminName) {
                welcomeAdminName.textContent = user.fullName;
            }

            // Hiển thị chữ cái đầu trong Avatar
            const firstLetter = user.fullName
                ? user.fullName.trim().charAt(0).toUpperCase()
                : "U";

            document.querySelectorAll(".user-avatar, .header-avatar")
                .forEach(avatar => {
                    avatar.textContent = firstLetter;
                });

        } catch (error) {
            console.error("Lỗi thông tin tài khoản:", error);

            logout();
            return;
        }

        // ========================================
        // 3. XỬ LÝ ĐĂNG XUẤT
        // ========================================

        const logoutButton = document.getElementById("logoutButton");

        if (logoutButton) {
            logoutButton.addEventListener("click", logout);
        }
    }
});
