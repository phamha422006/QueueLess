
// ============================================
// QUEUELESS - STAFF MANAGEMENT
// Quản lý nhân viên dành cho Admin
// ============================================

document.addEventListener("DOMContentLoaded", function () {

    // ========================================
    // 1. LẤY CÁC PHẦN TỬ HTML
    // ========================================

    const staffTableBody = document.getElementById("staffTableBody");

    const totalStaffCount = document.getElementById("totalStaffCount");
    const activeStaffCount = document.getElementById("activeStaffCount");
    const inactiveStaffCount = document.getElementById("inactiveStaffCount");

    const loadingMessage = document.getElementById("loadingMessage");
    const emptyMessage = document.getElementById("emptyMessage");
    const tableWrapper = document.getElementById("staffTableWrapper");

    const notification = document.getElementById("notification");

    const addStaffButton = document.getElementById("addStaffButton");
    const refreshStaffButton = document.getElementById("refreshStaffButton");

    const staffModal = document.getElementById("staffModal");
    const staffForm = document.getElementById("staffForm");

    const modalTitle = document.getElementById("modalTitle");

    const staffIdInput = document.getElementById("staffId");
    const staffFullNameInput = document.getElementById("staffFullName");
    const staffEmailInput = document.getElementById("staffEmail");
    const staffPasswordInput = document.getElementById("staffPassword");

    const passwordGroup = document.getElementById("passwordGroup");

    const saveStaffButton = document.getElementById("saveStaffButton");

    const closeModalButton = document.getElementById("closeModalButton");
    const cancelModalButton = document.getElementById("cancelModalButton");

    // Danh sách nhân viên
    let staffList = [];

    // ID nhân viên đang chỉnh sửa
    let editingStaffId = null;

    // Bộ đếm thời gian thông báo
    let notificationTimer = null;

    // ========================================
    // 2. TẠO KHU VỰC THÔNG BÁO TRONG MODAL
    // ========================================

    // Thông báo lỗi sẽ xuất hiện bên trong modal,
    // tránh bị lớp nền của modal che khuất.

    const modalNotification = document.createElement("div");

    modalNotification.id = "modalNotification";
    modalNotification.setAttribute("role", "alert");
    modalNotification.setAttribute("aria-live", "polite");

    modalNotification.style.display = "none";
    modalNotification.style.marginBottom = "18px";
    modalNotification.style.padding = "12px 14px";
    modalNotification.style.borderRadius = "8px";
    modalNotification.style.fontSize = "12px";
    modalNotification.style.lineHeight = "1.6";

    // Đặt thông báo trước form nhập liệu
    staffForm.parentNode.insertBefore(modalNotification, staffForm);

    // Hiển thị thông báo bên trong modal
    function showModalNotification(message, type = "error") {

        modalNotification.textContent = message;
        modalNotification.style.display = "block";

        if (type === "success") {
            modalNotification.style.color = "#176b45";
            modalNotification.style.backgroundColor = "#eaf8ef";
            modalNotification.style.border = "1px solid #c8e9d5";
        } else {
            modalNotification.style.color = "#b42318";
            modalNotification.style.backgroundColor = "#fff0f0";
            modalNotification.style.border = "1px solid #f2cccc";
        }
    }

    // Ẩn thông báo trong modal
    function hideModalNotification() {

        modalNotification.textContent = "";
        modalNotification.style.display = "none";
    }

    // ========================================
    // 3. HIỂN THỊ THÔNG BÁO CHUNG
    // ========================================

    function showNotification(message, type = "success") {

        notification.textContent = message;
        notification.className = `notification show ${type}`;

        if (notificationTimer !== null) {
            clearTimeout(notificationTimer);
        }

        notificationTimer = window.setTimeout(function () {

            notification.className = "notification";
            notificationTimer = null;

        }, 4000);
    }

    // ========================================
    // 4. XỬ LÝ KÝ TỰ HTML
    // ========================================

    function escapeHTML(value) {

        return String(value ?? "").replace(/[&<>"']/g, function (character) {

            const characters = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            };

            return characters[character];
        });
    }

    // ========================================
    // 5. CHUẨN HÓA DỮ LIỆU API
    // ========================================

    // Hỗ trợ camelCase và PascalCase
    function normalizeStaff(staff) {

        return {
            staffId: staff.staffId ?? staff.StaffId,
            fullName: staff.fullName ?? staff.FullName ?? "",
            email: staff.email ?? staff.Email ?? "",
            isActive: staff.isActive ?? staff.IsActive ?? false,
            createdAt: staff.createdAt ?? staff.CreatedAt
        };
    }

    // ========================================
    // 6. ĐỊNH DẠNG NGÀY TẠO
    // ========================================

    function formatDate(dateValue) {

        if (!dateValue) {
            return "Không xác định";
        }

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) {
            return "Không xác định";
        }

        return new Intl.DateTimeFormat("vi-VN", {
            timeZone: "Asia/Ho_Chi_Minh",
            day: "2-digit",
            month: "2-digit",
            year: "numeric"
        }).format(date);
    }

    // ========================================
    // 7. CẬP NHẬT THỐNG KÊ
    // ========================================

    function updateStatistics() {

        const total = staffList.length;

        const active = staffList.filter(function (staff) {
            return staff.isActive === true;
        }).length;

        const inactive = total - active;

        totalStaffCount.textContent = total;
        activeStaffCount.textContent = active;
        inactiveStaffCount.textContent = inactive;
    }

    // ========================================
    // 8. TẢI DANH SÁCH NHÂN VIÊN
    // ========================================

    async function loadStaff() {

        loadingMessage.hidden = false;
        loadingMessage.textContent = "Đang tải danh sách nhân viên...";

        emptyMessage.hidden = true;
        tableWrapper.hidden = true;

        refreshStaffButton.disabled = true;

        try {

            // GET: /api/staff
            const data = await apiRequest("/api/staff");

            let result = [];

            if (Array.isArray(data)) {

                result = data;

            } else if (data && Array.isArray(data.value)) {

                result = data.value;

            } else if (data && Array.isArray(data.Value)) {

                result = data.Value;

            } else {

                throw new Error("Dữ liệu danh sách nhân viên không hợp lệ.");
            }

            staffList = result.map(normalizeStaff);

            updateStatistics();
            renderStaff();

        } catch (error) {

            console.error("Không thể tải danh sách nhân viên:", error);

            totalStaffCount.textContent = "—";
            activeStaffCount.textContent = "—";
            inactiveStaffCount.textContent = "—";

            loadingMessage.hidden = false;
            loadingMessage.textContent =
                "Không thể tải danh sách nhân viên. " + error.message;

            showNotification(
                "Tải danh sách nhân viên thất bại: " + error.message,
                "error"
            );

        } finally {

            refreshStaffButton.disabled = false;
        }
    }

    // ========================================
    // 9. HIỂN THỊ DANH SÁCH NHÂN VIÊN
    // ========================================

    function renderStaff() {

        loadingMessage.hidden = true;
        staffTableBody.innerHTML = "";

        if (staffList.length === 0) {

            emptyMessage.hidden = false;
            tableWrapper.hidden = true;

            return;
        }

        emptyMessage.hidden = true;
        tableWrapper.hidden = false;

        staffList.forEach(function (staff) {

            const row = document.createElement("tr");

            // Trạng thái nhân viên
            const statusHTML = staff.isActive
                ? `<span class="staff-status active">Đang hoạt động</span>`
                : `<span class="staff-status inactive">Đã vô hiệu hóa</span>`;

            // Nút kích hoạt hoặc vô hiệu hóa
            const statusButton = staff.isActive
                ? `
                    <button
                        type="button"
                        class="action-button deactivate-button"
                        data-action="deactivate"
                        data-id="${escapeHTML(staff.staffId)}">
                        Vô hiệu hóa
                    </button>
                `
                : `
                    <button
                        type="button"
                        class="action-button activate-button"
                        data-action="activate"
                        data-id="${escapeHTML(staff.staffId)}">
                        Kích hoạt
                    </button>
                `;

            row.innerHTML = `
                <td>
                    <span class="staff-id">
                        #${escapeHTML(staff.staffId)}
                    </span>
                </td>

                <td>
                    <strong class="staff-name">
                        ${escapeHTML(staff.fullName)}
                    </strong>
                </td>

                <td>
                    <span class="staff-email">
                        ${escapeHTML(staff.email)}
                    </span>
                </td>

                <td>
                    <span class="staff-date">
                        ${formatDate(staff.createdAt)}
                    </span>
                </td>

                <td>
                    ${statusHTML}
                </td>

                <td>
                    <div class="action-buttons">

                        <button
                            type="button"
                            class="action-button edit-button"
                            data-action="edit"
                            data-id="${escapeHTML(staff.staffId)}">
                            Sửa
                        </button>

                        ${statusButton}

                    </div>
                </td>
            `;

            staffTableBody.appendChild(row);
        });
    }

    // ========================================
    // 10. MỞ MODAL
    // ========================================

    function openModal(staff = null) {

        staffForm.reset();
        hideModalNotification();

        if (staff) {

            // Chế độ chỉnh sửa
            editingStaffId = Number(staff.staffId);

            modalTitle.textContent = "Chỉnh sửa nhân viên";

            staffIdInput.value = staff.staffId;
            staffFullNameInput.value = staff.fullName;
            staffEmailInput.value = staff.email;

            passwordGroup.hidden = true;
            staffPasswordInput.required = false;

            saveStaffButton.textContent = "Lưu thay đổi";

        } else {

            // Chế độ thêm mới
            editingStaffId = null;

            modalTitle.textContent = "Thêm nhân viên mới";

            staffIdInput.value = "";

            passwordGroup.hidden = false;
            staffPasswordInput.required = true;

            saveStaffButton.textContent = "Lưu nhân viên";
        }

        saveStaffButton.disabled = false;

        staffModal.hidden = false;

        staffFullNameInput.focus();
    }

    // ========================================
    // 11. ĐÓNG MODAL
    // ========================================

    function closeModal() {

        staffModal.hidden = true;

        staffForm.reset();

        editingStaffId = null;

        hideModalNotification();

        passwordGroup.hidden = false;
        staffPasswordInput.required = true;

        saveStaffButton.disabled = false;
        saveStaffButton.textContent = "Lưu nhân viên";
    }

    addStaffButton.addEventListener("click", function () {
        openModal();
    });

    closeModalButton.addEventListener("click", closeModal);
    cancelModalButton.addEventListener("click", closeModal);

    // Nhấn ra ngoài modal để đóng
    staffModal.addEventListener("click", function (event) {

        if (event.target === staffModal) {
            closeModal();
        }
    });

    // Nhấn Escape để đóng modal
    document.addEventListener("keydown", function (event) {

        if (event.key === "Escape" && !staffModal.hidden) {
            closeModal();
        }
    });

    // ========================================
    // 12. KIỂM TRA DỮ LIỆU FORM
    // ========================================

    function validateForm() {

        const fullName = staffFullNameInput.value.trim();
        const email = staffEmailInput.value.trim();
        const password = staffPasswordInput.value;

        if (!fullName) {

            showModalNotification("Vui lòng nhập họ tên nhân viên.");

            staffFullNameInput.focus();

            return false;
        }

        if (fullName.length > 100) {

            showModalNotification("Họ tên không được vượt quá 100 ký tự.");

            staffFullNameInput.focus();

            return false;
        }

        if (!email) {

            showModalNotification("Vui lòng nhập email.");

            staffEmailInput.focus();

            return false;
        }

        // Chỉ kiểm tra mật khẩu khi thêm mới
        if (editingStaffId === null) {

            if (password.length < 8) {

                showModalNotification(
                    "Mật khẩu phải có ít nhất 8 ký tự."
                );

                staffPasswordInput.focus();

                return false;
            }

            const hasUppercase = /[A-Z]/.test(password);
            const hasLowercase = /[a-z]/.test(password);
            const hasNumber = /[0-9]/.test(password);

            if (!hasUppercase || !hasLowercase || !hasNumber) {

                showModalNotification(
                    "Mật khẩu cần có chữ hoa, chữ thường và chữ số."
                );

                staffPasswordInput.focus();

                return false;
            }
        }

        return true;
    }

    // ========================================
    // 13. LẤY NỘI DUNG LỖI TỪ API
    // ========================================

    function getErrorMessage(error) {

        const message = String(error?.message || "");

        // Nhận diện lỗi email đã tồn tại
        const duplicateKeywords = [
            "duplicate",
            "already exists",
            "already taken",
            "email is already",
            "email đã tồn tại",
            "email đã được sử dụng",
            "email này đã tồn tại"
        ];

        const lowerMessage = message.toLowerCase();

        const isDuplicate = duplicateKeywords.some(function (keyword) {
            return lowerMessage.includes(keyword);
        });

        if (isDuplicate) {
            return "Email này đã được sử dụng. Vui lòng nhập email khác.";
        }

        return message || "Đã xảy ra lỗi không xác định.";
    }

    // ========================================
    // 14. THÊM / CẬP NHẬT NHÂN VIÊN
    // ========================================

    staffForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        if (!validateForm()) {
            return;
        }

        // Ẩn thông báo lỗi cũ
        hideModalNotification();

        const isEditing = editingStaffId !== null;
        const currentStaffId = editingStaffId;

        const staffData = {
            fullName: staffFullNameInput.value.trim(),
            email: staffEmailInput.value.trim()
        };

        // Chặn nhấn nút nhiều lần
        saveStaffButton.disabled = true;
        saveStaffButton.textContent = "Đang lưu...";

        try {

            if (isEditing) {

                // PUT: /api/staff/{id}
                await apiRequest(
                    `/api/staff/${currentStaffId}`,
                    {
                        method: "PUT",
                        body: JSON.stringify(staffData)
                    }
                );

            } else {

                // POST: /api/staff
                staffData.password = staffPasswordInput.value;

                await apiRequest(
                    "/api/staff",
                    {
                        method: "POST",
                        body: JSON.stringify(staffData)
                    }
                );
            }

            // Chỉ đóng modal khi API thực hiện thành công
            closeModal();

            showNotification(
                isEditing
                    ? "Cập nhật thông tin nhân viên thành công!"
                    : "Thêm nhân viên mới thành công!",
                "success"
            );

            // Tải lại danh sách
            await loadStaff();

        } catch (error) {

            console.error("Lỗi khi lưu nhân viên:", error);

            const errorMessage = getErrorMessage(error);

            // Hiển thị lỗi ngay bên trong modal
            showModalNotification(
                "Không thể lưu thông tin nhân viên: " + errorMessage,
                "error"
            );

        } finally {

            // Luôn khôi phục nút lưu dù thành công hay thất bại
            saveStaffButton.disabled = false;

            if (!staffModal.hidden) {

                saveStaffButton.textContent = editingStaffId !== null
                    ? "Lưu thay đổi"
                    : "Lưu nhân viên";
            }
        }
    });

    // ========================================
    // 15. KÍCH HOẠT / VÔ HIỆU HÓA NHÂN VIÊN
    // ========================================

    async function updateStaffStatus(staff, isActive, button) {

        const actionText = isActive
            ? "kích hoạt"
            : "vô hiệu hóa";

        const confirmed = window.confirm(
            `Bạn có chắc chắn muốn ${actionText} tài khoản "${staff.fullName}" không?`
        );

        if (!confirmed) {
            return;
        }

        button.disabled = true;
        button.textContent = "Đang xử lý...";

        try {

            // PATCH: /api/staff/{id}/status?isActive=true/false
            await apiRequest(
                `/api/staff/${staff.staffId}/status?isActive=${isActive}`,
                {
                    method: "PATCH"
                }
            );

            showNotification(
                isActive
                    ? "Đã kích hoạt tài khoản nhân viên thành công."
                    : "Đã vô hiệu hóa tài khoản nhân viên thành công.",
                "success"
            );

            await loadStaff();

        } catch (error) {

            console.error("Lỗi cập nhật trạng thái nhân viên:", error);

            showNotification(
                "Không thể cập nhật trạng thái: " + error.message,
                "error"
            );

            button.disabled = false;
            button.textContent = isActive
                ? "Kích hoạt"
                : "Vô hiệu hóa";
        }
    }

    // ========================================
    // 16. XỬ LÝ NÚT SỬA / KÍCH HOẠT / VÔ HIỆU HÓA
    // ========================================

    staffTableBody.addEventListener("click", async function (event) {

        const button = event.target.closest("button[data-action]");

        if (!button) {
            return;
        }

        const action = button.dataset.action;
        const staffId = Number(button.dataset.id);

        const staff = staffList.find(function (item) {
            return Number(item.staffId) === staffId;
        });

        if (!staff) {

            showNotification(
                "Không tìm thấy thông tin nhân viên.",
                "error"
            );

            return;
        }

        if (action === "edit") {

            openModal(staff);

            return;
        }

        if (action === "deactivate") {

            await updateStaffStatus(staff, false, button);

            return;
        }

        if (action === "activate") {

            await updateStaffStatus(staff, true, button);
        }
    });

    // ========================================
    // 17. LÀM MỚI DANH SÁCH
    // ========================================

    refreshStaffButton.addEventListener("click", function () {
        loadStaff();
    });

    // ========================================
    // 18. KHỞI TẠO TRANG
    // ========================================

    loadStaff();

});
