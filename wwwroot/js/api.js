// ============================================
// QUEUELESS - API CONFIGURATION
// File dùng chung để giao tiếp với Backend
// ============================================

// API chạy cùng địa chỉ với Frontend
const API_BASE_URL = "";

// Lấy JWT Token của tab hiện tại
// sessionStorage giúp mỗi tab có phiên đăng nhập riêng
function getToken() {
    return sessionStorage.getItem("queueless_token");
}

// Hàm gọi API dùng chung
async function apiRequest(endpoint, options = {}) {
    // Tạo headers mặc định
    const headers = {
        "Content-Type": "application/json",
        ...options.headers
    };

    // Nếu tab hiện tại đã đăng nhập, tự động gửi JWT Token
    const token = getToken();

    if (token) {
        headers["Authorization"] = `Bearer ${token}`;
    }

    try {
        // Gửi request đến Backend
        const response = await fetch(
            `${API_BASE_URL}${endpoint}`,
            {
                ...options,
                headers
            }
        );

        // Đọc dữ liệu phản hồi từ server
        const contentType = response.headers.get("content-type");

        let data = null;

        if (contentType && contentType.includes("application/json")) {
            data = await response.json();
        } else {
            data = await response.text();
        }

        // Nếu server trả về lỗi
        if (!response.ok) {
            let errorMessage = "Đã xảy ra lỗi khi kết nối máy chủ.";

            if (data && typeof data === "object") {
                errorMessage =
                    data.message ||
                    (Array.isArray(data.errors)
                        ? data.errors.join(", ")
                        : errorMessage);
            }

            throw new Error(errorMessage);
        }

        return data;

    } catch (error) {
        // Chuyển lỗi về cho nơi gọi API xử lý
        console.error("API Error:", error);
        throw error;
    }
}