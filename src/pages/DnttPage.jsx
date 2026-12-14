import { useState } from "react";
import { Link, Route, Routes, useNavigate } from "react-router-dom";
import {
    Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
    IconButton, MenuItem, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow,
    TextField, Tooltip, Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import TableHeaderFilter from "../components/hoa-don/TableHeaderFilter";
import { PaymentStatus, VoucherFields } from "../components/dntt/DnttFields";
import useDnttData from "../components/dntt/useDnttData";
import DnttDetail from "../components/dntt/DnttDetail";
import DnttAdmin from "../components/dntt/DnttAdmin";
import { dnttRequest } from "../lib/api";
import { errorMessage, money, rootPath, statuses } from "../utils/dntt";

const columns = [
    ["code", "Mã phiếu"], ["title", "Tiêu đề"], ["content", "Nội dung thanh toán"],
    ["payee", "Bên nhận"], ["creator", "Người tạo"], ["amount", "Số tiền (đ)"], ["status", "Trạng thái"],
];
const empty = { title: "", contentId: "", payee: "", amount: null };
const emptyCatalog = { contents: [], types: [], mappings: [] };

function VoucherList({ session, catalog, setupLoading, setupError }) {
    const [filters, setFilters] = useState({});
    const [page, setPage] = useState(0);
    const [size, setSize] = useState(25);
    const [create, setCreate] = useState(false);
    const [form, setForm] = useState(empty);
    const [busy, setBusy] = useState(false);
    const [createError, setCreateError] = useState("");
    const [toDelete, setToDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState("");
    const navigate = useNavigate();
    const result = useDnttData("/vouchers", { ...filters, page, size });
    const updateFilter = (key, value) => {
        setPage(0);
        setFilters((current) => ({ ...current, [key]: value }));
    };
    const required = catalog.mappings.filter((row) => row.contentId === form.contentId)
        .map((row) => catalog.types.find((type) => type.id === row.typeId)?.name);
    async function save(event) {
        event.preventDefault();
        setBusy(true);
        setCreateError("");
        try {
            const saved = await dnttRequest("/vouchers", { method: "post", data: form });
            navigate(rootPath + "/" + saved.id);
        } catch (error) {
            setCreateError(errorMessage(error));
        } finally {
            setBusy(false);
        }
    }

    async function deleteVoucher() {
        if (!toDelete || deleting) return;
        setDeleting(true);
        setDeleteError("");
        try {
            await dnttRequest("/vouchers/" + toDelete.id, {
                method: "delete", data: { revision: toDelete.revision },
            });
            setToDelete(null);
            if (page > 0 && result.data?.rows.length === 1) setPage(page - 1);
            result.refresh();
        } catch (error) {
            setDeleteError(errorMessage(error));
            result.refresh();
        } finally {
            setDeleting(false);
        }
    }

    return (
        <Stack spacing={2}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} justifyContent="space-between">
                <Typography variant="h5">Danh sách đề nghị thanh toán</Typography>
                <Stack direction="row" gap={1} flexWrap="wrap">
                    {session?.catalog && <Button component={Link} to={rootPath + "/quan-tri"} startIcon={<SettingsOutlinedIcon />} variant="outlined">Quản trị</Button>}
                    <Button variant="contained" startIcon={<AddIcon />} disabled={setupLoading || Boolean(setupError)} onClick={() => {
                        setForm(empty); setCreateError(""); setCreate(true);
                    }}>Đăng ký phiếu</Button>
                </Stack>
            </Stack>
            <Paper variant="outlined" sx={{ overflow: "hidden" }}>
                <Stack direction="row" spacing={1.5} sx={{ p: 1.5, "& .MuiTextField-root": { maxWidth: 175, minWidth: 0 } }}>
                    {["from", "to"].map((key) => (
                        <TextField key={key} type="date" label={key === "from" ? "Từ ngày" : "Đến ngày"} size="small"
                            value={filters[key] || ""} onChange={(event) => updateFilter(key, event.target.value)}
                            slotProps={{ inputLabel: { shrink: true } }} />
                    ))}
                </Stack>
                {setupError && <Alert severity="error">{setupError}</Alert>}
                {result.error && <Alert severity="error">{result.error}</Alert>}
                <TableContainer sx={{ maxWidth: "100%" }}>
                    <Table size="small" sx={{ minWidth: 920 }}>
                        <TableHead><TableRow>
                            {columns.map(([key, label]) => (
                                <TableCell key={key} align={key === "amount" ? "right" : "left"}>
                                    <TableHeaderFilter label={label} active={Boolean(filters[key])}
                                        align={key === "amount" ? "right" : "left"} onClear={() => updateFilter(key, "")}>
                                        <TextField size="small" label={label} value={filters[key] || ""}
                                            select={key === "status"}
                                            onChange={(event) => updateFilter(key, key === "amount"
                                                ? event.target.value.replace(/\D/g, "").slice(0, 15) : event.target.value)}>
                                            {key === "status" && Object.entries(statuses).map(([id, [name]]) => (
                                                <MenuItem key={id} value={id}>{name}</MenuItem>
                                            ))}
                                        </TextField>
                                    </TableHeaderFilter>
                                </TableCell>
                            ))}
                            <TableCell align="center" sx={{ width: 84, whiteSpace: "nowrap" }}>Thao tác</TableCell>
                        </TableRow></TableHead>
                        <TableBody>
                            {(result.data?.rows || []).map((row) => (
                                <TableRow key={row.id} hover>
                                    <TableCell><Button component={Link} to={rootPath + "/" + row.id} size="small"
                                        sx={{ whiteSpace: "nowrap" }}>{row.code}</Button></TableCell>
                                    <TableCell sx={{ minWidth: 160 }}>{row.title}</TableCell>
                                    <TableCell>{row.content}</TableCell><TableCell>{row.payee}</TableCell>
                                    <TableCell>{row.creator}</TableCell><TableCell align="right">{money.format(row.amount)}</TableCell>
                                    <TableCell><PaymentStatus status={row.status} /></TableCell>
                                    <TableCell align="center">
                                        {row.canDelete && <Tooltip title="Xóa phiếu">
                                            <IconButton size="small" color="error" disabled={result.loading || deleting}
                                                aria-label={`Xóa phiếu ${row.code}`} onClick={() => { setDeleteError(""); setToDelete(row); }}>
                                                <DeleteOutlineIcon fontSize="small" />
                                            </IconButton>
                                        </Tooltip>}
                                    </TableCell>
                                </TableRow>
                            ))}
                            {!result.data?.rows.length && !result.error && (
                                <TableRow>
                                    <TableCell colSpan={columns.length + 1} align="center" sx={{ py: 1, color: "text.secondary" }}>
                                        {result.loading ? "Đang tải..." : "Không có phiếu phù hợp"}
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
                <TablePagination component="div" count={result.data?.total ?? -1} page={page} rowsPerPage={size}
                    rowsPerPageOptions={[10, 25, 50]} onPageChange={(_, value) => setPage(value)}
                    onRowsPerPageChange={(event) => { setSize(Number(event.target.value)); setPage(0); }}
                    labelRowsPerPage="Số dòng" labelDisplayedRows={({ from, to, count }) => count < 0 ? "…" : from + "–" + to + " / " + count}
                    sx={{ "& .MuiTablePagination-toolbar": { pl: 1, gap: { xs: 0.5, sm: 1 } },
                        "& .MuiTablePagination-spacer": { display: { xs: "none", sm: "block" } } }} />
            </Paper>
            <Dialog open={Boolean(toDelete)} onClose={() => !deleting && setToDelete(null)} fullWidth maxWidth="xs">
                <DialogTitle>Xóa đề nghị thanh toán?</DialogTitle>
                <DialogContent>
                    <Typography variant="body2">Bạn có chắc chắn muốn xóa phiếu {toDelete?.code}?</Typography>
                    {deleteError && <Alert severity="error" sx={{ mt: 1 }}>{deleteError}</Alert>}
                </DialogContent>
                <DialogActions>
                    <Button disabled={deleting} onClick={() => setToDelete(null)}>Hủy</Button>
                    <Button color="error" variant="contained" disabled={deleting || Boolean(deleteError)} onClick={deleteVoucher}>
                        {deleting ? "Đang xóa..." : "Xóa phiếu"}
                    </Button>
                </DialogActions>
            </Dialog>
            <Dialog open={create} onClose={() => !busy && setCreate(false)} fullWidth maxWidth="sm">
                <Box component="form" onSubmit={save}>
                    <DialogTitle>Đăng ký đề nghị thanh toán</DialogTitle>
                    <DialogContent>
                        <Stack spacing={1.5}>
                            {createError && <Alert severity="error">{createError}</Alert>}
                            <VoucherFields value={form} onChange={setForm} contents={catalog.contents} disabled={busy} />
                            {form.contentId && <Typography variant="body2" color="text.secondary">
                                Tài liệu bắt buộc · {required.length ? required.join(", ") : "Chưa có loại bắt buộc"}
                            </Typography>}
                        </Stack>
                    </DialogContent>
                    <DialogActions>
                        <Button onClick={() => setCreate(false)} disabled={busy}>Hủy</Button>
                        <Button variant="contained" type="submit" disabled={busy || !form.amount}>Lưu nháp</Button>
                    </DialogActions>
                </Box>
            </Dialog>
        </Stack>
    );
}

export default function DnttPage() {
    const session = useDnttData("/session");
    const catalog = useDnttData("/catalog");
    const error = session.error || catalog.error;
    const ready = Boolean(session.data && catalog.data);
    const pending = error ? <Alert severity="error">{error}</Alert> : <CircularProgress size={24} />;
    return (
        <Routes>
            <Route index element={<VoucherList session={session.data} catalog={catalog.data || emptyCatalog}
                setupLoading={!ready} setupError={error} />} />
            <Route path=":id" element={ready ? <DnttDetail catalog={catalog.data} /> : pending} />
            <Route path="quan-tri" element={!ready ? pending : session.data.catalog ? (
                <Stack spacing={2}>
                    <Box><Button component={Link} to={rootPath} startIcon={<ArrowBackIcon />}>Danh sách phiếu</Button></Box>
                    <DnttAdmin session={session.data} catalog={catalog.data} refreshCatalog={catalog.refresh}
                        catalogLoading={catalog.loading} />
                </Stack>
            ) : <Alert severity="error">Bạn không có quyền quản trị mục này.</Alert>} />
        </Routes>
    );
}
