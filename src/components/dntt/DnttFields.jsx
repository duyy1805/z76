import { Chip, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { NumericFormat } from "react-number-format";
import { amountWords, statuses } from "../../utils/dntt";

export function PaymentStatus({ status }) {
    const [label, color] = statuses[status] || [status, "default"];
    return <Chip size="small" color={color} label={label} />;
}

export function VoucherFields({ value, onChange, contents, frozen, disabled }) {
    const set = (name, next) => onChange({ ...value, [name]: next });
    return (
        <Stack spacing={2} sx={{ pt: 0.75 }}>
            <TextField required size="small" label="Tiêu đề" value={value.title} disabled={disabled}
                onChange={(event) => set("title", event.target.value)} slotProps={{ htmlInput: { maxLength: 250 } }} />
            <TextField required size="small" label="Nội dung thanh toán" select={!frozen} disabled={disabled || frozen}
                value={frozen ? value.content : value.contentId || ""} onChange={(event) => set("contentId", event.target.value)}>
                {contents.filter((row) => row.active || row.id === value.contentId).map((row) => (
                    <MenuItem key={row.id} value={row.id} disabled={!row.active}>{row.name}</MenuItem>
                ))}
            </TextField>
            <TextField required size="small" label="Đơn vị nhận" value={value.payee} disabled={disabled}
                onChange={(event) => set("payee", event.target.value)} slotProps={{ htmlInput: { maxLength: 250 } }} />
            <Stack spacing={0.5}>
                <NumericFormat customInput={TextField} required size="small" label="Số tiền (đ)"
                    value={value.amount ?? ""} valueIsNumericString thousandSeparator="." decimalSeparator=","
                    decimalScale={0} allowNegative={false} isAllowed={({ value: digits }) => digits.length <= 15}
                    onValueChange={({ floatValue }, info) => {
                        if (info.source === "event") set("amount", floatValue ?? null);
                    }} disabled={disabled} />
                <Typography variant="body2" color="text.secondary" aria-live="polite">
                    Số tiền bằng chữ · {value.amount == null ? "—" : amountWords(value.amount)}
                </Typography>
            </Stack>
        </Stack>
    );
}
