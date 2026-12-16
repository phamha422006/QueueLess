
// ============================================
// QUEUELESS - AUTHENTICATION
// Xử lý đăng nhập, đăng ký và phân quyền
// ============================================

document.addEventListener("DOMContentLoaded", function () {

    // ========================================
    // 1. ĐIỀU HƯỚNG THEO VAI TRÒ
    // ========================================

    function redirectByRole(roles) {

        if (roles.includes("Admin")) {
            window.location.href = "/pages/admin/dashboard.html";
        }
        else if (roles.includes("Staff")) {
            window.location.href = "/pages/staff/dashboard.html";
        }
        else if (roles.includes("Customer")) {
            window.location.href = "/pages/customer/dashboard.html";
        }
        else {
            throw new Error("Tài khoản chưa được cấp vai trò hợp lệ.");
        }
    }


    // ========================================
    // 2. ĐĂNG XUẤT
    // ========================================

    function logout() {

        // Chỉ xóa phiên đăng nhập của tab hiện tại
        sessionStorage.removeItem("queueless_token");
        sessionStorage.removeItem("queueless_user");

        window.location.replace("/login.html");
    }


    // ========================================
    // 3. XỬ LÝ ĐĂNG NHẬP
    // ========================================

    const loginForm = document.getElementById("loginForm");

    if (loginForm) {

        const loginMessage =
            document.getElementById("loginMessage");

        const loginButton =
            document.getElementById("loginButton");

        loginForm.addEventListener("submit", async function (event) {

            event.preventDefault();

            const email =
                document.getElementById("email").value.trim();

            const password =
                document.getElementById("password").value;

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
                sessionStorage.setItem(
                    "queueless_token",
                    result.token
                );

                // Lưu thông tin người dùng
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

            }
            catch (error) {

                loginMessage.textContent =
                    error.message || "Đăng nhập không thành công.";

                loginMessage.className = "form-message error";

                loginButton.disabled = false;
                loginButton.innerHTML = 'Đăng nhập <span>→</span>';
            }
        });
    }


    // ========================================
    // 4. XỬ LÝ ĐĂNG KÝ CUSTOMER
    // ========================================

    const registerForm =
        document.getElementById("registerForm");

    if (registerForm) {

        const registerMessage =
            document.getElementById("registerMessage");

        const registerButton =
            document.getElementById("registerButton");

        registerForm.addEventListener("submit", async function (event) {

            event.preventDefault();

            const fullName =
                document.getElementById("fullName").value.trim();

            const email =
                document.getElementById("registerEmail").value.trim();

            const password =
                document.getElementById("registerPassword").value;

            const confirmPassword =
                document.getElementById("confirmPassword").value;

            // Xóa thông báo cũ
            registerMessage.textContent = "";
            registerMessage.className = "form-message";

            // Kiểm tra họ tên
            if (!fullName) {
                registerMessage.textContent =
                    "Họ tên không được để trống.";

                registerMessage.className = "form-message error";
                return;
            }

            if (fullName.length > 100) {
                registerMessage.textContent =
                    "Họ tên không được vượt quá 100 ký tự.";

                registerMessage.className = "form-message error";
                return;
            }

            // Kiểm tra mật khẩu theo chính sách Backend
            const passwordRegex =
                /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

            if (!passwordRegex.test(password)) {
                registerMessage.textContent =
                    "Mật khẩu cần ít nhất 8 ký tự, gồm chữ hoa, chữ thường và chữ số.";

                registerMessage.className = "form-message error";
                return;
            }

            // Kiểm tra xác nhận mật khẩu
            if (password !== confirmPassword) {
                registerMessage.textContent =
                    "Mật khẩu xác nhận không khớp.";

                registerMessage.className = "form-message error";
                return;
            }

            // Khóa nút khi đang gửi API
            registerButton.disabled = true;
            registerButton.innerHTML = "Đang đăng ký...";

            try {

                // Gửi dữ liệu đến AuthController
                // ConfirmPassword chỉ kiểm tra ở Frontend
                const result = await apiRequest("/api/auth/register", {
                    method: "POST",
                    body: JSON.stringify({
                        fullName: fullName,
                        email: email,
                        password: password
                    })
                });

                // Hiển thị thông báo thành công
                registerMessage.textContent =
                    result.message || "Đăng ký tài khoản thành công!";

                registerMessage.className = "form-message success";

                // Xóa dữ liệu sau khi đăng ký
                registerForm.reset();

            }
            catch (error) {

                // Hiển thị lỗi từ Backend
                registerMessage.textContent =
                    error.message || "Đăng ký không thành công.";

                registerMessage.className = "form-message error";
            }
            finally {

                // Luôn mở lại nút kể cả khi API lỗi
                registerButton.disabled = false;
                registerButton.innerHTML = 'Đăng ký <span>→</span>';
            }
        });
    }


    // ========================================
    // 5. BẢO VỆ CÁC TRANG DASHBOARD
    // ========================================

    const dashboardBody =
        document.querySelector(".dashboard-body");

    if (dashboardBody) {

        // Kiểm tra phiên đăng nhập của tab hiện tại
        const token =
            sessionStorage.getItem("queueless_token");

        const userData =
            sessionStorage.getItem("queueless_user");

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
            }
            else if (path.includes("/staff/")) {
                requiredRole = "Staff";
            }
            else if (path.includes("/customer/")) {
                requiredRole = "Customer";
            }

            // Kiểm tra người dùng có đúng vai trò không
            if (!requiredRole || !roles.includes(requiredRole)) {
                window.location.replace("/login.html");
                return;
            }

            // Hiển thị tên người dùng
            const adminName =
                document.getElementById("adminName");

            const headerAdminName =
                document.getElementById("headerAdminName");

            const welcomeAdminName =
                document.getElementById("welcomeAdminName");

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

        }
        catch (error) {

            console.error("Lỗi thông tin tài khoản:", error);

            logout();
            return;
        }


        // ========================================
        // 6. XỬ LÝ ĐĂNG XUẤT
        // ========================================

        const logoutButton =
            document.getElementById("logoutButton");

        if (logoutButton) {
            logoutButton.addEventListener("click", logout);
        }
    }

});
