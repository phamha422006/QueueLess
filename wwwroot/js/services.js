
/* ============================================
   QUEUELESS - SERVICE MANAGEMENT
   Quản lý dịch vụ dành cho Admin
============================================ */

document.addEventListener("DOMContentLoaded", function () {

    // ========================================
    // 1. LẤY CÁC PHẦN TỬ HTML
    // ========================================

    const serviceTableBody = document.getElementById("servicesTableBody");
    const serviceCount = document.getElementById("serviceCount");

    const loadingMessage = document.getElementById("loadingMessage");
    const emptyMessage = document.getElementById("emptyMessage");
    const tableWrapper = document.getElementById("servicesTableWrapper");

    const notification = document.getElementById("notification");

    const addServiceButton = document.getElementById("addServiceButton");
    const refreshServicesButton = document.getElementById("refreshServicesButton");

    const serviceModal = document.getElementById("serviceModal");
    const serviceForm = document.getElementById("serviceForm");

    const modalTitle = document.getElementById("modalTitle");

    const serviceIdInput = document.getElementById("serviceId");
    const serviceNameInput = document.getElementById("serviceName");
    const serviceDescriptionInput = document.getElementById("serviceDescription");
    const serviceDurationInput = document.getElementById("serviceDuration");

    const saveServiceButton = document.getElementById("saveServiceButton");

    const closeModalButton = document.getElementById("closeModalButton");
    const cancelModalButton = document.getElementById("cancelModalButton");

    // Lưu danh sách dịch vụ
    let services = [];

    // ID dịch vụ đang chỉnh sửa
    let editingServiceId = null;

    // ========================================
    // 2. HIỂN THỊ THÔNG BÁO
    // ========================================

    function showNotification(message, type = "success") {

        notification.textContent = message;
        notification.className = `notification show ${type}`;

        window.setTimeout(function () {
            notification.className = "notification";
        }, 4000);
    }

    // ========================================
    // 3. XỬ LÝ KÝ TỰ HTML
    // ========================================

    // Tránh đưa trực tiếp nội dung người dùng nhập vào HTML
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
    // 4. CHUẨN HÓA DỮ LIỆU API
    // ========================================

    // API hiện trả về camelCase.
    // Hàm này hỗ trợ cả camelCase và PascalCase.
    function normalizeService(service) {

        return {
            serviceId: service.serviceId ?? service.ServiceId,
            name: service.name ?? service.Name ?? "",
            description: service.description ?? service.Description ?? "",
            durationMinutes: service.durationMinutes ?? service.DurationMinutes,
            isActive: service.isActive ?? service.IsActive,
            createdAt: service.createdAt ?? service.CreatedAt
        };
    }

    // ========================================
    // 5. ĐỊNH DẠNG NGÀY TẠO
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
    // 6. TẢI DANH SÁCH DỊCH VỤ
    // ========================================

    async function loadServices() {

        loadingMessage.hidden = false;
        loadingMessage.textContent = "Đang tải danh sách dịch vụ...";

        emptyMessage.hidden = true;
        tableWrapper.hidden = true;

        refreshServicesButton.disabled = true;

        try {

            // GET: /api/services
            const data = await apiRequest("/api/services");

            // Hỗ trợ cả API trả về mảng trực tiếp
            // và API trả về object có thuộc tính value.
            let serviceList = [];

            if (Array.isArray(data)) {

                serviceList = data;

            } else if (data && Array.isArray(data.value)) {

                serviceList = data.value;

            } else if (data && Array.isArray(data.Value)) {

                serviceList = data.Value;
            }

            // Chuẩn hóa tất cả dữ liệu trước khi hiển thị
            services = serviceList.map(normalizeService);

            renderServices();

        } catch (error) {

            console.error("Không thể tải dịch vụ:", error);

            services = [];
            serviceCount.textContent = "—";

            loadingMessage.hidden = false;
            loadingMessage.textContent =
                "Không thể tải danh sách dịch vụ. " + error.message;

            showNotification(
                "Tải danh sách dịch vụ thất bại: " + error.message,
                "error"
            );

        } finally {

            refreshServicesButton.disabled = false;
        }
    }

    // ========================================
    // 7. HIỂN THỊ DANH SÁCH DỊCH VỤ
    // ========================================

    function renderServices() {

        loadingMessage.hidden = true;
        serviceTableBody.innerHTML = "";

        // Cập nhật số lượng dịch vụ
        serviceCount.textContent = services.length;

        if (services.length === 0) {

            emptyMessage.hidden = false;
            tableWrapper.hidden = true;

            return;
        }

        emptyMessage.hidden = true;
        tableWrapper.hidden = false;

        services.forEach(function (service) {

            const row = document.createElement("tr");

            row.innerHTML = `
                <td>
                    <span class="service-id">
                        #${escapeHTML(service.serviceId)}
                    </span>
                </td>

                <td>
                    <strong class="service-name">
                        ${escapeHTML(service.name)}
                    </strong>
                </td>

                <td>
                    <span class="service-description">
                        ${escapeHTML(service.description || "Chưa có mô tả")}
                    </span>
                </td>

                <td>
                    <span class="service-duration">
                        ${escapeHTML(service.durationMinutes)} phút
                    </span>
                </td>

                <td>
                    <span class="service-date">
                        ${formatDate(service.createdAt)}
                    </span>
                </td>

                <td>
                    <span class="status-badge">
                        Đang hoạt động
                    </span>
                </td>

                <td>
                    <div class="action-buttons">

                        <button
                            type="button"
                            class="action-button edit-button"
                            data-action="edit"
                            data-id="${escapeHTML(service.serviceId)}">
                            Sửa
                        </button>

                        <button
                            type="button"
                            class="action-button deactivate-button"
                            data-action="deactivate"
                            data-id="${escapeHTML(service.serviceId)}">
                            Ngừng
                        </button>

                    </div>
                </td>
            `;

            serviceTableBody.appendChild(row);
        });
    }

    // ========================================
    // 8. MỞ MODAL
    // ========================================

    function openModal(service = null) {

        serviceForm.reset();

        if (service) {

            // Chế độ chỉnh sửa
            editingServiceId = Number(service.serviceId);

            modalTitle.textContent = "Chỉnh sửa dịch vụ";

            serviceIdInput.value = service.serviceId;
            serviceNameInput.value = service.name;
            serviceDescriptionInput.value = service.description || "";
            serviceDurationInput.value = service.durationMinutes;

            saveServiceButton.textContent = "Lưu thay đổi";

        } else {

            // Chế độ thêm mới
            editingServiceId = null;

            modalTitle.textContent = "Thêm dịch vụ mới";

            serviceIdInput.value = "";

            saveServiceButton.textContent = "Lưu dịch vụ";
        }

        serviceModal.hidden = false;
        serviceNameInput.focus();
    }

    // ========================================
    // 9. ĐÓNG MODAL
    // ========================================

    function closeModal() {

        serviceModal.hidden = true;
        serviceForm.reset();

        editingServiceId = null;

        saveServiceButton.disabled = false;
        saveServiceButton.textContent = "Lưu dịch vụ";
    }

    addServiceButton.addEventListener("click", function () {
        openModal();
    });

    closeModalButton.addEventListener("click", closeModal);
    cancelModalButton.addEventListener("click", closeModal);

    // Nhấn ra ngoài modal để đóng
    serviceModal.addEventListener("click", function (event) {

        if (event.target === serviceModal) {
            closeModal();
        }
    });

    // Nhấn Escape để đóng modal
    document.addEventListener("keydown", function (event) {

        if (event.key === "Escape" && !serviceModal.hidden) {
            closeModal();
        }
    });

    // ========================================
    // 10. KIỂM TRA DỮ LIỆU FORM
    // ========================================

    function validateForm() {

        const name = serviceNameInput.value.trim();
        const description = serviceDescriptionInput.value.trim();
        const duration = Number(serviceDurationInput.value);

        if (!name) {

            showNotification("Vui lòng nhập tên dịch vụ.", "error");

            serviceNameInput.focus();

            return false;
        }

        if (name.length > 150) {

            showNotification(
                "Tên dịch vụ không được vượt quá 150 ký tự.",
                "error"
            );

            serviceNameInput.focus();

            return false;
        }

        if (description.length > 500) {

            showNotification(
                "Mô tả không được vượt quá 500 ký tự.",
                "error"
            );

            serviceDescriptionInput.focus();

            return false;
        }

        if (
            serviceDurationInput.value.trim() === "" ||
            !Number.isInteger(duration) ||
            duration < 1 ||
            duration > 1440
        ) {

            showNotification(
                "Thời lượng phải là số nguyên từ 1 đến 1440 phút.",
                "error"
            );

            serviceDurationInput.focus();

            return false;
        }

        return true;
    }

    // ========================================
    // 11. THÊM / CẬP NHẬT DỊCH VỤ
    // ========================================

    serviceForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        if (!validateForm()) {
            return;
        }

        // Gửi dữ liệu theo camelCase
        const serviceData = {
            name: serviceNameInput.value.trim(),
            description: serviceDescriptionInput.value.trim() || null,
            durationMinutes: Number(serviceDurationInput.value)
        };

        // Lưu trạng thái trước khi gửi request
        const isEditing = editingServiceId !== null;
        const currentServiceId = editingServiceId;

        saveServiceButton.disabled = true;
        saveServiceButton.textContent = "Đang lưu...";

        try {

            if (isEditing) {

                // PUT: /api/services/{id}
                await apiRequest(
                    `/api/services/${currentServiceId}`,
                    {
                        method: "PUT",
                        body: JSON.stringify(serviceData)
                    }
                );

                showNotification(
                    "Cập nhật dịch vụ thành công!",
                    "success"
                );

            } else {

                // POST: /api/services
                await apiRequest(
                    "/api/services",
                    {
                        method: "POST",
                        body: JSON.stringify(serviceData)
                    }
                );

                showNotification(
                    "Thêm dịch vụ mới thành công!",
                    "success"
                );
            }

            closeModal();

            // Tải lại danh sách sau khi lưu
            await loadServices();

        } catch (error) {

            console.error("Lỗi khi lưu dịch vụ:", error);

            showNotification(
                "Không thể lưu dịch vụ: " + error.message,
                "error"
            );

        } finally {

            saveServiceButton.disabled = false;
        }
    });

    // ========================================
    // 12. XỬ LÝ NÚT SỬA / NGỪNG HOẠT ĐỘNG
    // ========================================

    serviceTableBody.addEventListener("click", async function (event) {

        const button = event.target.closest("button[data-action]");

        if (!button) {
            return;
        }

        const action = button.dataset.action;
        const serviceId = Number(button.dataset.id);

        const service = services.find(function (item) {
            return Number(item.serviceId) === serviceId;
        });

        if (!service) {

            showNotification(
                "Không tìm thấy thông tin dịch vụ.",
                "error"
            );

            return;
        }

        // ------------------------------------
        // CHỈNH SỬA DỊCH VỤ
        // ------------------------------------

        if (action === "edit") {

            openModal(service);

            return;
        }

        // ------------------------------------
        // NGỪNG HOẠT ĐỘNG DỊCH VỤ
        // ------------------------------------

        if (action === "deactivate") {

            const confirmed = window.confirm(
                `Bạn có chắc chắn muốn ngừng hoạt động dịch vụ "${service.name}" không?\n\nDữ liệu dịch vụ vẫn được giữ trong database.`
            );

            if (!confirmed) {
                return;
            }

            button.disabled = true;
            button.textContent = "Đang xử lý...";

            try {

                // DELETE: /api/services/{id}
                // Backend thực hiện soft delete
                await apiRequest(
                    `/api/services/${serviceId}`,
                    {
                        method: "DELETE"
                    }
                );

                showNotification(
                    "Đã ngừng hoạt động dịch vụ thành công.",
                    "success"
                );

                // Tải lại danh sách sau khi ngừng
                await loadServices();

            } catch (error) {

                console.error("Lỗi khi ngừng dịch vụ:", error);

                showNotification(
                    "Không thể ngừng hoạt động dịch vụ: " + error.message,
                    "error"
                );

                button.disabled = false;
                button.textContent = "Ngừng";
            }
        }
    });

    // ========================================
    // 13. LÀM MỚI DANH SÁCH
    // ========================================

    refreshServicesButton.addEventListener("click", function () {
        loadServices();
    });

    // ========================================
    // 14. KHỞI TẠO TRANG
    // ========================================

    // Tải danh sách dịch vụ khi mở trang
    loadServices();

});
