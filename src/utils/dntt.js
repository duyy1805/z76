export const statuses = {
    Draft: ["Nháp", "default"],
    TBP: ["Chờ Trưởng bộ phận", "warning"],
    Review: ["Chờ Nhân viên phụ trách", "info"],
    KTT: ["Chờ Kế toán trưởng", "primary"],
    GD: ["Chờ Giám đốc", "secondary"],
    Returned: ["Trả lại", "error"],
    Completed: ["Hoàn thành", "success"],
};

export const paymentRoles = {
    DNTT_Admin: "Quản trị đề nghị thanh toán",
    DNTT_AdminDanhMuc: "Quản lý danh mục",
    DNTT_TBP: "Trưởng bộ phận",
    DNTT_KTT: "Kế toán trưởng",
    DNTT_GD: "Giám đốc",
};

export const rootPath = "/de-nghi-thanh-toan";
export const money = new Intl.NumberFormat("vi-VN");
const dateTime = new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});

export function displayDate(date) {
    return date ? dateTime.format(new Date(date)) : "—";
}

export function amountWords(amount) {
    if (!Number.isSafeInteger(amount) || amount < 0 || amount > 999999999999999) return "—";
    if (amount === 0) return "Không đồng";
    const digits = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];
    const groups = ["", "nghìn", "triệu", "tỷ", "nghìn tỷ"];
    const words = [];
    for (let i = groups.length - 1; i >= 0; i -= 1) {
        const group = Math.floor(amount / 1000 ** i) % 1000;
        if (!group) continue;
        const hundreds = Math.floor(group / 100);
        const tens = Math.floor(group / 10) % 10;
        const ones = group % 10;
        const readHundreds = hundreds > 0 || words.length > 0;
        if (readHundreds) words.push(digits[hundreds], "trăm");
        if (tens > 1) words.push(digits[tens], "mươi");
        if (tens === 1) words.push("mười");
        if (!tens && ones && readHundreds) words.push("lẻ");
        if (ones === 1 && tens > 1) words.push("mốt");
        else if (ones === 5 && tens) words.push("lăm");
        else if (ones) words.push(digits[ones]);
        if (groups[i]) words.push(groups[i]);
    }
    const sentence = [...words, "đồng"].join(" ");
    return sentence[0].toUpperCase() + sentence.slice(1);
}

export function errorMessage(error) {
    let data = error?.response?.data;
    if (data instanceof ArrayBuffer) {
        try { data = JSON.parse(new TextDecoder().decode(data)); } catch { data = null; }
    }
    return data?.message || error?.message || "Không thể xử lý yêu cầu.";
}
