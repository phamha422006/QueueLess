
/* ============================================
   QUEUELESS - SCHEDULE MANAGEMENT
   Quản lý lịch làm việc dành cho Admin
============================================ */

// ============================================
// 1. KHAI BÁO BIẾN
// ============================================

// Lưu dữ liệu lịch làm việc và nhân viên
let schedules = [];
let staffMembers = [];

// Lưu ID lịch đang được chỉnh sửa
let editingScheduleId = null;

// Thứ trong tuần
const dayNames = {
    0: "Chủ Nhật",
    1: "Thứ Hai",
    2: "Thứ Ba",
    3: "Thứ Tư",
    4: "Thứ Năm",
    5: "Thứ Sáu",
    6: "Thứ Bảy"
};

// ============================================
// 2. LẤY ELEMENT TỪ HTML
// ============================================

const notification = document.getElementById("notification");

const totalScheduleCount = document.getElementById("totalScheduleCount");
const activeScheduleCount = document.getElementById("activeScheduleCount");
const inactiveScheduleCount = document.getElementById("inactiveScheduleCount");

const loadingMessage = document.getElementById("loadingMessage");
const emptyMessage = document.getElementById("emptyMessage");
const scheduleTableWrapper = document.getElementById("scheduleTableWrapper");
const scheduleTableBody = document.getElementById("scheduleTableBody");

const staffFilter = document.getElementById("staffFilter");

const addScheduleButton = document.getElementById("addScheduleButton");
const refreshScheduleButton = document.getElementById("refreshScheduleButton");

const scheduleModal = document.getElementById("scheduleModal");
const scheduleForm = document.getElementById("scheduleForm");

const modalTitle = document.getElementById("modalTitle");
const modalNotification = document.getElementById("modalNotification");

const scheduleIdInput = document.getElementById("scheduleId");
const scheduleStaffInput = document.getElementById("scheduleStaff");
const scheduleDayInput = document.getElementById("scheduleDay");
const scheduleStartTimeInput = document.getElementById("scheduleStartTime");
const scheduleEndTimeInput = document.getElementById("scheduleEndTime");

const saveScheduleButton = document.getElementById("saveScheduleButton");
const closeModalButton = document.getElementById("closeModalButton");
const cancelModalButton = document.getElementById("cancelModalButton");

// ============================================
// 3. HÀM HỖ TRỢ ĐỌC DỮ LIỆU
// ============================================

// Hỗ trợ cả camelCase và PascalCase
function getValue(object, camelName, pascalName) {
    return object?.[camelName] ?? object?.[pascalName];
}

// Lấy ID nhân viên
function getStaffId(staff) {
    return Number(getValue(staff, "staffId", "StaffId"));
}

// Lấy ID lịch
function getScheduleId(schedule) {
    return Number(getValue(schedule, "scheduleId", "ScheduleId"));
}

// Lấy trạng thái lịch
function isScheduleActive(schedule) {
    return getValue(schedule, "isActive", "IsActive") === true;
}

// Lấy trạng thái nhân viên
function isStaffActive(staff) {
    return getValue(staff, "isActive", "IsActive") === true;
}

// Chuyển thời gian từ HH:mm:ss thành HH:mm
function normalizeTime(time) {
    if (!time) {
        return "";
    }

    return String(time).substring(0, 5);
}

// Chống hiển thị HTML không an toàn từ dữ liệu API
function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return entities[character];
    });
}

// Lấy tên nhân viên từ lịch
function getScheduleStaffName(schedule) {
    return getValue(schedule, "staffName", "StaffName") || "Không xác định";
}

// Lấy thứ từ lịch
function getScheduleDay(schedule) {
    const day = Number(getValue(schedule, "dayOfWeek", "DayOfWeek"));

    return dayNames[day] ?? "Không xác định";
}

// ============================================
// 4. THÔNG BÁO
// ============================================

// Hiển thị thông báo chung trên trang
function showNotification(message, type = "success") {
    notification.textContent = message;
    notification.className = `notification show ${type}`;

    // Tự ẩn thông báo sau 4 giây
    setTimeout(() => {
        notification.className = "notification";
        notification.textContent = "";
    }, 4000);
}

// Ẩn thông báo chung
function hideNotification() {
    notification.className = "notification";
    notification.textContent = "";
}

// Hiển thị thông báo trong modal
function showModalNotification(message, type = "error") {
    modalNotification.textContent = message;
    modalNotification.className = `modal-notification ${type}`;
    modalNotification.hidden = false;
}

// Ẩn thông báo trong modal
function hideModalNotification() {
    modalNotification.textContent = "";
    modalNotification.hidden = true;
    modalNotification.className = "modal-notification";
}

// ============================================
// 5. HIỂN THỊ TRẠNG THÁI TẢI
// ============================================

function showLoading() {
    loadingMessage.hidden = false;
    emptyMessage.hidden = true;
    scheduleTableWrapper.hidden = true;
}

function hideLoading() {
    loadingMessage.hidden = true;
}

// ============================================
// 6. LẤY DANH SÁCH NHÂN VIÊN
// ============================================

async function loadStaffMembers() {
    try {
        const response = await apiRequest("/api/staff");

        // Đảm bảo dữ liệu trả về là mảng
        staffMembers = Array.isArray(response) ? response : [];

        renderStaffFilter();
        renderStaffOptions();

    } catch (error) {
        console.error("Lỗi tải danh sách nhân viên:", error);

        showNotification(
            error.message || "Không thể tải danh sách nhân viên.",
            "error"
        );
    }
}

// ============================================
// 7. HIỂN THỊ BỘ LỌC NHÂN VIÊN
// ============================================

function renderStaffFilter() {
    const selectedValue = staffFilter.value;

    staffFilter.innerHTML = `
        <option value="">Tất cả nhân viên</option>
    `;

    staffMembers.forEach(staff => {
        const staffId = getStaffId(staff);
        const fullName = getValue(staff, "fullName", "FullName") || "Chưa có tên";

        const option = document.createElement("option");

        option.value = staffId;
        option.textContent = fullName;

        staffFilter.appendChild(option);
    });

    // Giữ lựa chọn cũ nếu nhân viên vẫn còn trong danh sách
    if (
        selectedValue &&
        staffMembers.some(staff => String(getStaffId(staff)) === selectedValue)
    ) {
        staffFilter.value = selectedValue;
    }
}

// ============================================
// 8. HIỂN THỊ DANH SÁCH NHÂN VIÊN TRONG MODAL
// ============================================

function renderStaffOptions(selectedStaffId = "") {
    scheduleStaffInput.innerHTML = `
        <option value="">-- Chọn nhân viên --</option>
    `;

    // Chỉ hiển thị nhân viên đang hoạt động khi tạo lịch mới
    const activeStaff = staffMembers.filter(isStaffActive);

    activeStaff.forEach(staff => {
        const staffId = getStaffId(staff);
        const fullName = getValue(staff, "fullName", "FullName") || "Chưa có tên";

        const option = document.createElement("option");

        option.value = staffId;
        option.textContent = fullName;

        scheduleStaffInput.appendChild(option);
    });

    // Khi chỉnh sửa lịch cũ, giữ lại nhân viên của lịch đó.
    // Trường hợp nhân viên đã bị vô hiệu hóa thì vẫn hiển thị để nhận biết.
    if (
        selectedStaffId &&
        !activeStaff.some(staff => getStaffId(staff) === Number(selectedStaffId))
    ) {
        const selectedStaff = staffMembers.find(
            staff => getStaffId(staff) === Number(selectedStaffId)
        );

        if (selectedStaff) {
            const option = document.createElement("option");

            option.value = selectedStaffId;
            option.textContent =
                `${getValue(selectedStaff, "fullName", "FullName")} (Đã vô hiệu hóa)`;

            scheduleStaffInput.appendChild(option);
        }
    }

    if (selectedStaffId) {
        scheduleStaffInput.value = String(selectedStaffId);
    }
}

// ============================================
// 9. LẤY DANH SÁCH LỊCH LÀM VIỆC
// ============================================

async function loadSchedules() {
    showLoading();
    hideNotification();

    try {
        const response = await apiRequest("/api/staff-schedules");

        schedules = Array.isArray(response) ? response : [];

        renderStatistics();
        renderSchedules();

    } catch (error) {
        console.error("Lỗi tải lịch làm việc:", error);

        showNotification(
            error.message || "Không thể tải danh sách lịch làm việc.",
            "error"
        );

        schedules = [];

        renderStatistics();
        renderSchedules();

    } finally {
        hideLoading();
    }
}

// ============================================
// 10. THỐNG KÊ LỊCH LÀM VIỆC
// ============================================

function renderStatistics() {
    const total = schedules.length;

    const active = schedules.filter(isScheduleActive).length;

    const inactive = total - active;

    totalScheduleCount.textContent = total;
    activeScheduleCount.textContent = active;
    inactiveScheduleCount.textContent = inactive;
}

// ============================================
// 11. LỌC DANH SÁCH LỊCH
// ============================================

function getFilteredSchedules() {
    const selectedStaffId = staffFilter.value;

    if (!selectedStaffId) {
        return schedules;
    }

    return schedules.filter(schedule => {
        const staffId = getValue(schedule, "staffId", "StaffId");

        return String(staffId) === selectedStaffId;
    });
}

// ============================================
// 12. HIỂN THỊ BẢNG LỊCH LÀM VIỆC
// ============================================

function renderSchedules() {
    const filteredSchedules = getFilteredSchedules();

    scheduleTableBody.innerHTML = "";

    if (filteredSchedules.length === 0) {
        emptyMessage.hidden = false;
        scheduleTableWrapper.hidden = true;

        return;
    }

    emptyMessage.hidden = true;
    scheduleTableWrapper.hidden = false;

    filteredSchedules.forEach(schedule => {
        const scheduleId = getScheduleId(schedule);

        const staffName = getScheduleStaffName(schedule);

        const dayName = getScheduleDay(schedule);

        const startTime = normalizeTime(
            getValue(schedule, "startTime", "StartTime")
        );

        const endTime = normalizeTime(
            getValue(schedule, "endTime", "EndTime")
        );

        const active = isScheduleActive(schedule);

        const statusHtml = active
            ? `<span class="schedule-status active">Đang hoạt động</span>`
            : `<span class="schedule-status inactive">Đã vô hiệu hóa</span>`;

        // Chỉ lịch đang hoạt động mới có thao tác chỉnh sửa/vô hiệu hóa
        const actionHtml = active
            ? `
                <div class="action-buttons">
                    <button
                        type="button"
                        class="action-button edit-button"
                        data-action="edit"
                        data-id="${scheduleId}">
                        Chỉnh sửa
                    </button>

                    <button
                        type="button"
                        class="action-button deactivate-button"
                        data-action="deactivate"
                        data-id="${scheduleId}">
                        Vô hiệu hóa
                    </button>
                </div>
            `
            : `<span class="no-action-text">Không có thao tác</span>`;

        const row = document.createElement("tr");

        row.innerHTML = `
            <td class="schedule-id">#${scheduleId}</td>

            <td class="schedule-staff-name">
                ${escapeHtml(staffName)}
            </td>

            <td class="schedule-day">
                ${escapeHtml(dayName)}
            </td>

            <td class="schedule-time">
                ${escapeHtml(startTime)}
            </td>

            <td class="schedule-time">
                ${escapeHtml(endTime)}
            </td>

            <td>
                ${statusHtml}
            </td>

            <td>
                ${actionHtml}
            </td>
        `;

        scheduleTableBody.appendChild(row);
    });
}

// ============================================
// 13. MỞ MODAL THÊM LỊCH
// ============================================

function openAddModal() {
    editingScheduleId = null;

    scheduleForm.reset();

    scheduleIdInput.value = "";

    modalTitle.textContent = "Thêm lịch làm việc";

    saveScheduleButton.textContent = "Lưu lịch làm việc";

    // Khi thêm mới, cho phép chọn nhân viên
    scheduleStaffInput.disabled = false;

    renderStaffOptions();

    hideModalNotification();

    scheduleModal.hidden = false;
}

// ============================================
// 14. MỞ MODAL CHỈNH SỬA LỊCH
// ============================================

function openEditModal(scheduleId) {
    const schedule = schedules.find(
        item => getScheduleId(item) === Number(scheduleId)
    );

    if (!schedule) {
        showNotification("Không tìm thấy lịch làm việc.", "error");
        return;
    }

    if (!isScheduleActive(schedule)) {
        showNotification(
            "Lịch làm việc đã bị vô hiệu hóa.",
            "error"
        );
        return;
    }

    editingScheduleId = Number(scheduleId);

    scheduleIdInput.value = scheduleId;

    modalTitle.textContent = "Chỉnh sửa lịch làm việc";

    saveScheduleButton.textContent = "Lưu thay đổi";

    // Lấy ID nhân viên đang sở hữu lịch
    const staffId = getValue(schedule, "staffId", "StaffId");

    renderStaffOptions(staffId);

    // Không cho thay đổi nhân viên vì API PUT chỉ cập nhật ngày và giờ
    scheduleStaffInput.disabled = true;

    scheduleDayInput.value = String(
        getValue(schedule, "dayOfWeek", "DayOfWeek")
    );

    scheduleStartTimeInput.value = normalizeTime(
        getValue(schedule, "startTime", "StartTime")
    );

    scheduleEndTimeInput.value = normalizeTime(
        getValue(schedule, "endTime", "EndTime")
    );

    hideModalNotification();

    scheduleModal.hidden = false;
}

// ============================================
// 15. ĐÓNG MODAL
// ============================================

function closeModal() {
    scheduleModal.hidden = true;

    scheduleForm.reset();

    editingScheduleId = null;

    scheduleStaffInput.disabled = false;

    hideModalNotification();
}

// ============================================
// 16. KIỂM TRA DỮ LIỆU FORM
// ============================================

function validateScheduleForm() {
    const staffId = scheduleStaffInput.value;

    const dayOfWeek = scheduleDayInput.value;

    const startTime = scheduleStartTimeInput.value;

    const endTime = scheduleEndTimeInput.value;

    if (!editingScheduleId && !staffId) {
        showModalNotification("Vui lòng chọn nhân viên.");
        return false;
    }

    if (dayOfWeek === "") {
        showModalNotification("Vui lòng chọn ngày làm việc.");
        return false;
    }

    if (!startTime || !endTime) {
        showModalNotification("Vui lòng nhập đầy đủ khung giờ làm việc.");
        return false;
    }

    // So sánh giờ theo định dạng HH:mm
    if (endTime <= startTime) {
        showModalNotification(
            "Giờ kết thúc phải sau giờ bắt đầu."
        );
        return false;
    }

    return true;
}

// ============================================
// 17. LƯU LỊCH LÀM VIỆC
// ============================================


async function saveSchedule(event) {
    event.preventDefault();

    hideModalNotification();

    if (!validateScheduleForm()) {
        return;
    }

    // Lưu lại trạng thái trước khi đóng modal
    const isEditing = editingScheduleId !== null;

    // API TimeOnly nhận chuỗi HH:mm:ss
    const startTime = `${scheduleStartTimeInput.value}:00`;
    const endTime = `${scheduleEndTimeInput.value}:00`;

    const dayOfWeek = Number(scheduleDayInput.value);

    let endpoint = "/api/staff-schedules";
    let method = "POST";
    let requestData;

    if (isEditing) {
        endpoint = `/api/staff-schedules/${editingScheduleId}`;
        method = "PUT";

        requestData = {
            dayOfWeek,
            startTime,
            endTime
        };
    } else {
        requestData = {
            staffId: Number(scheduleStaffInput.value),
            dayOfWeek,
            startTime,
            endTime
        };
    }

    saveScheduleButton.disabled = true;
    saveScheduleButton.textContent = "Đang lưu...";

    try {
        await apiRequest(endpoint, {
            method,
            body: JSON.stringify(requestData)
        });

        closeModal();

        await loadSchedules();

        showNotification(
            isEditing
                ? "Cập nhật lịch làm việc thành công."
                : "Thêm lịch làm việc thành công.",
            "success"
        );

    } catch (error) {
        console.error("Lỗi lưu lịch làm việc:", error);

        showModalNotification(
            error.message || "Không thể lưu lịch làm việc."
        );

    } finally {
        saveScheduleButton.disabled = false;

        saveScheduleButton.textContent = isEditing
            ? "Lưu thay đổi"
            : "Lưu lịch làm việc";
    }
}


// ============================================
// 18. VÔ HIỆU HÓA LỊCH
// ============================================

async function deactivateSchedule(scheduleId) {
    const schedule = schedules.find(
        item => getScheduleId(item) === Number(scheduleId)
    );

    if (!schedule) {
        showNotification("Không tìm thấy lịch làm việc.", "error");
        return;
    }

    if (!isScheduleActive(schedule)) {
        showNotification(
            "Lịch làm việc này đã được vô hiệu hóa.",
            "error"
        );
        return;
    }

    const staffName = getScheduleStaffName(schedule);
    const dayName = getScheduleDay(schedule);

    const confirmed = confirm(
        `Bạn có chắc muốn vô hiệu hóa lịch làm việc này?\n\n` +
        `Nhân viên: ${staffName}\n` +
        `Ngày: ${dayName}\n` +
        `Giờ: ${normalizeTime(getValue(schedule, "startTime", "StartTime"))} - ` +
        `${normalizeTime(getValue(schedule, "endTime", "EndTime"))}`
    );

    if (!confirmed) {
        return;
    }

    try {
        await apiRequest(`/api/staff-schedules/${scheduleId}`, {
            method: "DELETE"
        });

        await loadSchedules();

        showNotification(
            "Vô hiệu hóa lịch làm việc thành công.",
            "success"
        );

    } catch (error) {
        console.error("Lỗi vô hiệu hóa lịch:", error);

        showNotification(
            error.message || "Không thể vô hiệu hóa lịch làm việc.",
            "error"
        );
    }
}

// ============================================
// 19. XỬ LÝ SỰ KIỆN TRÊN BẢNG
// ============================================

function handleTableAction(event) {
    const button = event.target.closest("button[data-action]");

    if (!button) {
        return;
    }

    const action = button.dataset.action;
    const scheduleId = button.dataset.id;

    if (action === "edit") {
        openEditModal(scheduleId);
    }

    if (action === "deactivate") {
        deactivateSchedule(scheduleId);
    }
}

// ============================================
// 20. GẮN SỰ KIỆN
// ============================================

// Mở modal thêm lịch
addScheduleButton.addEventListener("click", openAddModal);

// Làm mới danh sách
refreshScheduleButton.addEventListener("click", async () => {
    await loadStaffMembers();
    await loadSchedules();

    showNotification("Đã làm mới danh sách lịch làm việc.", "success");
});

// Lọc theo nhân viên
staffFilter.addEventListener("change", renderSchedules);

// Lưu form
scheduleForm.addEventListener("submit", saveSchedule);

// Đóng modal
closeModalButton.addEventListener("click", closeModal);
cancelModalButton.addEventListener("click", closeModal);

// Đóng modal khi nhấn vùng bên ngoài
scheduleModal.addEventListener("click", event => {
    if (event.target === scheduleModal) {
        closeModal();
    }
});

// Xử lý nút thao tác trong bảng
scheduleTableBody.addEventListener("click", handleTableAction);

// ============================================
// 21. KHỞI TẠO TRANG
// ============================================

async function initializeSchedulePage() {
    await loadStaffMembers();
    await loadSchedules();
}

// Chạy khi HTML đã tải xong
document.addEventListener("DOMContentLoaded", initializeSchedulePage);
