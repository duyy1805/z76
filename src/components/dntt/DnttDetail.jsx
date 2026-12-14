import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
    Alert, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
    Divider, FormControlLabel, LinearProgress, MenuItem, Paper, Stack, TextField, Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import AttachFileIcon from "@mui/icons-material/AttachFile";
import CheckIcon from "@mui/icons-material/Check";
import SendOutlinedIcon from "@mui/icons-material/SendOutlined";
import UndoIcon from "@mui/icons-material/Undo";
import DownloadIcon from "@mui/icons-material/Download";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import { PaymentStatus, VoucherFields } from "./DnttFields";
import useDnttData from "./useDnttData";
import { dnttRequest } from "../../lib/api";
import { displayDate, errorMessage, money, rootPath, statuses } from "../../utils/dntt";

const Pdf = lazy(() => import("./DnttPdf"));
const accept = ".pdf,.png,.jpg,.jpeg";
const historyLabels = {
    Create: "Lưu nháp", Edit: "Cập nhật phiếu", Submit: "Trình", Resubmit: "Trình lại", Approve: "Duyệt",
    ReturnVoucher: "Trả phiếu", ReturnFile: "Trả tài liệu", Upload: "Tải tài liệu", Replace: "Nộp phiên bản mới",
    Remove: "Xóa tài liệu", Annotate: "Ghi chú PDF", Comment: "Nhận xét tài liệu",
};

function historyCaption(event) {
    if (["ReturnVoucher", "Approve"].includes(event.action)) return event.message;
    if (["Upload", "Replace", "ReturnFile"].includes(event.action)) {
        const details = JSON.parse(event.message);
        return details.reason || details.fileName;
    }
    if (event.action === "Remove") {
        try { return JSON.parse(event.message)?.fileName || null; } catch { return null; }
    }
    return null;
}

function ImagePreview({ path, version }) {
    const [image, setImage] = useState("");
    const [error, setError] = useState("");
    useEffect(() => {
        const abort = new AbortController();
        let url;
        dnttRequest(path, { signal: abort.signal, binary: true }).then((data) => {
            if (!abort.signal.aborted) {
                url = URL.createObjectURL(new Blob([data], { type: version.mime }));
                setImage(url);
            }
        }).catch((failure) => {
            if (!abort.signal.aborted) setError(errorMessage(failure));
        });
        return () => { abort.abort(); if (url) URL.revokeObjectURL(url); };
    }, [path, version.mime]);
    if (error) return <Alert severity="error">{error}</Alert>;
    if (!image) return <CircularProgress size={20} />;
    return <Box component="img" src={image} alt={version.fileName} sx={{ width: "100%", maxHeight: 600, objectFit: "contain" }} />;
}

async function saveFile(path, version) {
    const data = await dnttRequest(path, { binary: true });
    const href = URL.createObjectURL(new Blob([data], { type: version.mime }));
    const link = document.createElement("a");
    link.href = href;
    link.download = version.fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(href), 10000);
}

function VersionPanel({ version, current, path, editable, busy, onSave, onComment }) {
    const [downloadError, setDownloadError] = useState("");
    const [comment, setComment] = useState("");
    const filePath = path + "/versions/" + version.id + "/file";
    return (
        <Paper variant="outlined" sx={{ p: 1.5, minWidth: 0 }}>
            <Stack spacing={1}>
                <Stack direction="row" justifyContent="space-between" alignItems="baseline" gap={0.5}>
                    <Typography fontWeight={700}>Phiên bản {version.version}{current ? " · Hiện tại" : ""}</Typography>
                    <Button startIcon={<DownloadIcon />} size="small" onClick={async () => {
                        try { await saveFile(filePath, version); setDownloadError(""); }
                        catch (error) { setDownloadError(errorMessage(error)); }
                    }}>Tải xuống</Button>
                </Stack>
                <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>{version.fileName}</Typography>
                <Typography variant="caption" color="text.secondary">
                    {version.uploader || version.uploadedBy} · {displayDate(version.uploadedAt)}
                </Typography>
                {version.returnReason && <Alert severity="warning">
                    <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{version.returnReason}</Typography>
                    <Typography variant="caption">{version.returnedByName} · {displayDate(version.returnedAt)}</Typography>
                </Alert>}
                {downloadError && <Alert severity="error">{downloadError}</Alert>}
                {version.mime === "application/pdf" ? (
                    <Suspense fallback={<CircularProgress size={20} />}>
                        <Pdf version={version} path={filePath} editable={editable} busy={busy} onSave={onSave} />
                    </Suspense>
                ) : <>
                    <ImagePreview version={version} path={filePath} />
                    {version.comments.map((note) => (
                        <Box key={note.id}>
                            <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{note.text}</Typography>
                            <Typography variant="caption" color="text.secondary">{note.author} · {displayDate(note.createdAt)}</Typography>
                        </Box>
                    ))}
                    {editable && <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "start" }}>
                        <TextField label="Nhận xét tài liệu" size="small" multiline fullWidth value={comment}
                            onChange={(event) => setComment(event.target.value)} slotProps={{ htmlInput: { maxLength: 1000 } }} />
                        <Button variant="outlined" size="small" disabled={busy || !comment.trim()} sx={{ whiteSpace: "nowrap" }}
                            onClick={async () => { if (await onComment(comment)) setComment(""); }}>Lưu nhận xét</Button>
                    </Stack>}
                </>}
            </Stack>
        </Paper>
    );
}

function VersionsDialog({ doc, path, busy, allowed, onClose, onSave, onComment, error }) {
    const [older, setOlder] = useState(doc.versions[1]?.id ?? "");
    const current = doc.versions[0];
    const previous = doc.versions.find((version) => version.id === older);
    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="xl">
            <DialogTitle>{doc.label}</DialogTitle>
            <DialogContent>
                <Stack spacing={1.5} sx={{ pt: 0.75 }}>
                    {error && <Alert severity="error">{error}</Alert>}
                    {doc.versions.length > 1 && <TextField select label="So sánh với phiên bản" size="small" value={older}
                        onChange={(event) => setOlder(event.target.value)} sx={{ maxWidth: 260 }}>
                        <MenuItem value="">Chỉ xem bản hiện tại</MenuItem>
                        {doc.versions.slice(1).map((version) => (
                            <MenuItem key={version.id} value={version.id}>Phiên bản {version.version} · {displayDate(version.uploadedAt)}</MenuItem>
                        ))}
                    </TextField>}
                    <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: {
                        xs: "minmax(0, 1fr)", md: previous ? "repeat(2, minmax(0, 1fr))" : "minmax(0, 1fr)",
                    } }}>
                        {previous && <VersionPanel key={previous.id} version={previous} path={path} />}
                        <VersionPanel key={current.id} current version={current} path={path} editable={allowed.review && doc.active && !doc.returned}
                            busy={busy} onSave={(note) => onSave(current.id, note)} onComment={(text) => onComment(current.id, text)} />
                    </Box>
                </Stack>
            </DialogContent>
            <DialogActions><Button onClick={onClose}>Đóng</Button></DialogActions>
        </Dialog>
    );
}

const reasonsDialog = {
    submit: ["Trình phiếu", "Trình lại"], approve: ["Xác nhận duyệt"], return: ["Trả cả phiếu"],
    "return-files": ["Trả tài liệu đã chọn"], remove: ["Xóa tài liệu khỏi phiếu"],
};

export default function DnttDetail({ catalog }) {
    const { id } = useParams();
    return <VoucherDetail key={id} id={id} catalog={catalog} />;
}

function VoucherDetail({ id, catalog }) {
    const path = "/vouchers/" + id;
    const result = useDnttData(path);
    const voucher = result.data;
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [dialogError, setDialogError] = useState("");
    const [form, setForm] = useState(null);
    const [action, setAction] = useState("");
    const [reason, setReason] = useState("");
    const [selected, setSelected] = useState({});
    const [view, setView] = useState(null);
    const [remove, setRemove] = useState(null);
    const [typeId, setTypeId] = useState("");
    const [other, setOther] = useState("");

    if (!voucher) return result.error ? (
        <Stack spacing={1}><Box><Button component={Link} to={rootPath} startIcon={<ArrowBackIcon />}>Danh sách phiếu</Button></Box>
            <Alert severity="error">{result.error}</Alert></Stack>
    ) : <CircularProgress size={24} />;

    const { allowed, requirements } = voucher;
    const documents = voucher.documents.filter((doc) => doc.active);
    const document = documents.find((item) => item.id === view);
    const chosen = Object.keys(selected).length;
    const locked = busy || result.loading;
    const inDialog = action || form || document;
    const requirementTypes = new Set(requirements.map((item) => item.typeId));
    const availableTypes = catalog.types.filter((type) => type.active || requirementTypes.has(type.id));
    const missing = requirements.filter((item) => !documents.some((doc) => doc.active && doc.typeId === item.typeId));
    const fileReturn = voucher.status === "Returned" && voucher.returnMode === "Files";

    async function run(operation) {
        setBusy(true);
        setError("");
        setDialogError("");
        try {
            await operation();
            result.refresh();
            return true;
        } catch (failure) {
            const message = errorMessage(failure);
            if (inDialog) setDialogError(message);
            else setError(message);
            result.refresh();
            return false;
        } finally {
            setBusy(false);
        }
    }

    const mutate = (suffix, data, method = "post") => dnttRequest(path + suffix, {
        method, data: { ...data, revision: voucher.revision },
    });

    async function uploadFiles(files, existingId) {
        await run(async () => {
            let revision = voucher.revision;
            for (const file of files) {
                const data = new FormData();
                data.append("file", file);
                data.append("revision", revision);
                if (existingId) data.append("documentId", existingId);
                else if (typeId === "other") data.append("label", other);
                else data.append("typeId", typeId);
                try {
                    const saved = await dnttRequest(path + "/documents", { method: "post", data });
                    revision = saved.revision;
                } catch (failure) {
                    throw new Error(file.name + " · " + errorMessage(failure));
                }
            }
        });
    }

    const openAction = (kind) => { setReason(""); setDialogError(""); setAction(kind); };

    async function confirmAction(event) {
        event.preventDefault();
        if (await run(() => {
            if (action === "remove") return mutate("/documents/" + remove, {}, "delete");
            const files = action === "return-files" ? Object.entries(selected).map(([docId, note]) => ({
                documentId: Number(docId), versionId: note.versionId, reason: note.reason,
            })) : undefined;
            return mutate("/" + action, { reason, note: reason, files });
        })) {
            setAction("");
            setSelected({});
        }
    }

    return (
        <Stack spacing={2}>
            <Box><Button component={Link} to={rootPath} startIcon={<ArrowBackIcon />}>Danh sách phiếu</Button></Box>
            <Stack direction={{ xs: "column", sm: "row" }} gap={1} justifyContent="space-between" alignItems={{ sm: "start" }}>
                <Stack spacing={0.5} sx={{ minWidth: 0 }}>
                    <Typography variant="h5" sx={{ overflowWrap: "anywhere" }}>{voucher.title}</Typography>
                    <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
                        <Typography variant="body2" color="text.secondary">{voucher.code}</Typography>
                        <PaymentStatus status={voucher.status} />
                    </Stack>
                </Stack>
                <Stack direction="row" gap={1} flexWrap="wrap">
                    {allowed.edit && <Button variant="outlined" startIcon={<EditOutlinedIcon />} disabled={locked}
                        onClick={() => { setDialogError(""); setForm(voucher); }}>Sửa phiếu</Button>}
                    {allowed.submit && <Button variant="contained" startIcon={<SendOutlinedIcon />} disabled={locked}
                        onClick={() => openAction("submit")}>{voucher.submittedAt ? "Trình lại" : "Trình"}</Button>}
                    {allowed.approve && <Button variant="contained" startIcon={<CheckIcon />} disabled={locked}
                        onClick={() => openAction("approve")}>{allowed.review ? "Chuyển Kế toán trưởng" : "Duyệt"}</Button>}
                    {allowed.returnVoucher && <Button color="warning" variant="outlined" startIcon={<UndoIcon />} disabled={locked}
                        onClick={() => openAction("return")}>Trả phiếu</Button>}
                </Stack>
            </Stack>
            {result.loading && <LinearProgress />}
            {(error || result.error) && <Alert severity="error">{error || result.error}</Alert>}
            {voucher.status === "Returned" && !fileReturn && <Alert severity="warning">
                {voucher.history.find((h) => h.action === "ReturnVoucher")?.message}
            </Alert>}
            <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, display: "grid", gap: 1.5,
                gridTemplateColumns: { xs: "1fr", sm: "repeat(2,minmax(0,1fr))", lg: "repeat(3,minmax(0,1fr))" } }}>
                {[
                    ["Nội dung thanh toán", voucher.content], ["Số tiền", money.format(voucher.amount) + " đ"],
                    ["Đơn vị nhận", voucher.payee], ["Người đăng ký", voucher.creator],
                    ["Nhân viên phụ trách", voucher.reviewerName], ["Ngày tạo", displayDate(voucher.createdAt)],
                ].map(([key, value]) => <Box key={key}><Typography variant="caption" color="text.secondary">{key}</Typography>
                    <Typography variant="body2" fontWeight={600} sx={{ overflowWrap: "anywhere" }}>{value || "—"}</Typography></Box>)}
            </Paper>
            <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 } }}>
                <Stack spacing={1.5}>
                    <Stack direction="row" flexWrap="wrap" gap={1} alignItems="center" justifyContent="space-between">
                        <Typography variant="h6">Tài liệu đính kèm</Typography>
                        {allowed.review && <Button color="warning" variant="outlined" startIcon={<UndoIcon />}
                            onClick={() => openAction("return-files")} disabled={!chosen || locked}>Trả tài liệu {chosen ? "(" + chosen + ")" : ""}</Button>}
                    </Stack>
                    {requirements.length > 0 && <Stack direction="row" gap={0.75} flexWrap="wrap">
                        {requirements.map((req) => {
                            const absent = missing.some((item) => item.typeId === req.typeId);
                            return <Chip key={req.typeId} size="small" variant="outlined" color={absent ? "warning" : "success"}
                                label={req.name + (absent ? " · Thiếu" : " · Đã có")} />;
                        })}
                    </Stack>}
                    {fileReturn && <Alert severity="warning">Cập nhật hoặc xóa tài liệu bị trả, bổ sung đủ tài liệu bắt buộc rồi bấm Trình lại.</Alert>}
                    {allowed.replace && <Stack direction={{ xs: "column", sm: "row" }} gap={1} alignItems={{ sm: "center" }}>
                        <TextField select size="small" label="Loại tài liệu" value={typeId} onChange={(event) => setTypeId(event.target.value)}
                            sx={{ minWidth: { sm: 230 } }}>
                            {availableTypes.map((type) => <MenuItem key={type.id} value={type.id}>{type.name}</MenuItem>)}
                            <MenuItem value="other">Khác</MenuItem>
                        </TextField>
                        {typeId === "other" && <TextField size="small" label="Tên tài liệu khác" value={other}
                            slotProps={{ htmlInput: { maxLength: 200 } }} onChange={(event) => setOther(event.target.value)} />}
                        <Button component="label" variant="outlined" startIcon={<AttachFileIcon />}
                            disabled={locked || !typeId || (typeId === "other" && !other.trim())}>
                            Tải file
                            <input hidden multiple type="file" accept={accept} onChange={(event) => {
                                const files = Array.from(event.target.files); event.target.value = ""; if (files.length) uploadFiles(files);
                            }} />
                        </Button>
                        <Typography variant="caption" color="text.secondary">PDF, PNG, JPEG · tối đa 15 MB/file</Typography>
                    </Stack>}
                    {!documents.length && <Typography color="text.secondary" variant="body2">Chưa có tài liệu</Typography>}
                    {documents.map((doc) => {
                        const version = doc.versions[0];
                        if (!version) return null;
                        return (
                            <Stack key={doc.id} spacing={0.5} sx={{ borderTop: 1, borderColor: "divider", pt: 1.25 }}>
                                <Stack direction={{ xs: "column", md: "row" }} gap={1} justifyContent="space-between" alignItems={{ md: "center" }}>
                                    <Box sx={{ minWidth: 0 }}>
                                        {allowed.review && doc.active ? <FormControlLabel label={doc.label} control={<Checkbox size="small"
                                            checked={Boolean(selected[doc.id])} inputProps={{ "aria-label": "Chọn trả " + version.fileName }}
                                            onChange={(event) => setSelected((current) => {
                                                const next = { ...current };
                                                if (event.target.checked) next[doc.id] = { versionId: version.id, reason: "" };
                                                else delete next[doc.id];
                                                return next;
                                            })} />} /> : <Typography fontWeight={700}>{doc.label}</Typography>}
                                        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                                            {version.fileName} · {doc.versions.length} phiên bản
                                        </Typography>
                                    </Box>
                                    <Stack direction="row" flexWrap="wrap" gap={0.5} alignItems="center">
                                        {doc.returned && <Chip size="small" color="error" label="Bị trả" />}
                                        <Button size="small" onClick={() => { setDialogError(""); setView(doc.id); }}>
                                            {doc.versions.length > 1 ? "Xem và so sánh" : "Xem tài liệu"}
                                        </Button>
                                        {doc.active && allowed.replace && <Button size="small" component="label"
                                            disabled={locked}>Nộp bản mới
                                            <input hidden type="file" accept={accept} onChange={(event) => {
                                                const files = Array.from(event.target.files); event.target.value = "";
                                                if (files.length) uploadFiles(files, doc.id);
                                            }} />
                                        </Button>}
                                        {doc.active && allowed.replace && <Button size="small" color="error" disabled={locked}
                                            onClick={() => { setRemove(doc.id); openAction("remove"); }}>Xóa</Button>}
                                    </Stack>
                                </Stack>
                                {version.returnReason && <Typography variant="body2" color="error.main" sx={{ overflowWrap: "anywhere" }}>
                                    {version.returnReason}
                                </Typography>}
                            </Stack>
                        );
                    })}
                </Stack>
            </Paper>
            <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 } }}>
                <Typography variant="h6" sx={{ mb: 1 }}>Lịch sử xử lý</Typography>
                <Stack spacing={1} divider={<Divider flexItem />}>
                    {voucher.history.map((event) => <Box key={event.id}>
                        <Typography variant="body2" fontWeight={700}>
                            {historyLabels[event.action] || event.action}{event.action === "Approve" && " · " + (statuses[event.stage]?.[0] || event.stage)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">{event.actor} · {displayDate(event.createdAt)}</Typography>
                        {historyCaption(event) && <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>{historyCaption(event)}</Typography>}
                    </Box>)}
                </Stack>
            </Paper>
            {form && <Dialog open onClose={() => !busy && setForm(null)} fullWidth maxWidth="sm">
                <Box component="form" onSubmit={async (event) => {
                    event.preventDefault(); if (await run(() => mutate("", form, "put"))) setForm(null);
                }}>
                    <DialogTitle>Sửa phiếu</DialogTitle>
                    <DialogContent>
                        {dialogError && <Alert severity="error">{dialogError}</Alert>}
                        <VoucherFields value={form} onChange={setForm} contents={catalog.contents} frozen={Boolean(voucher.submittedAt)} disabled={busy} />
                    </DialogContent>
                    <DialogActions><Button onClick={() => setForm(null)} disabled={busy}>Hủy</Button>
                        <Button type="submit" variant="contained" disabled={locked || !form.amount}>Lưu thay đổi</Button></DialogActions>
                </Box>
            </Dialog>}
            {action && <Dialog open onClose={() => !busy && setAction("")} fullWidth maxWidth="sm">
                <Box component="form" onSubmit={confirmAction}>
                    <DialogTitle>{reasonsDialog[action][action === "submit" && voucher.submittedAt ? 1 : 0]}</DialogTitle>
                    <DialogContent>
                        <Stack spacing={1.5} sx={{ pt: 0.75 }}>
                            {dialogError && <Alert severity="error">{dialogError}</Alert>}
                            {["return", "approve"].includes(action) && <TextField multiline minRows={2} value={reason}
                                required={action === "return"} label={action === "return" ? "Lý do trả phiếu" : "Ghi chú"}
                                slotProps={{ htmlInput: { maxLength: 1000 } }} onChange={(event) => setReason(event.target.value)} />}
                            {action === "return-files" && documents.filter((doc) => selected[doc.id]).map((doc) => (
                                <TextField multiline minRows={2} required key={doc.id} value={selected[doc.id].reason}
                                    label={"Lý do trả " + doc.versions[0].fileName} slotProps={{ htmlInput: { maxLength: 1000 } }}
                                    onChange={(event) => setSelected((current) => ({ ...current,
                                        [doc.id]: { ...current[doc.id], reason: event.target.value },
                                    }))} />
                            ))}
                            {action === "remove" && <Alert severity="warning">Xóa vĩnh viễn {documents.find((doc) => doc.id === remove)?.versions[0]?.fileName} và tất cả phiên bản, ghi chú của tài liệu này?</Alert>}
                        </Stack>
                    </DialogContent>
                    <DialogActions><Button onClick={() => setAction("")} disabled={busy}>Hủy</Button>
                        <Button type="submit" variant="contained" disabled={locked}>Xác nhận</Button></DialogActions>
                </Box>
            </Dialog>}
            {document && <VersionsDialog key={document.id} doc={document} path={path} busy={locked} allowed={allowed}
                onClose={() => setView(null)} onSave={(versionId, note) => run(() => mutate("/versions/" + versionId + "/annotations", note))}
                onComment={(versionId, text) => run(() => mutate("/versions/" + versionId + "/comments", { text }))}
                error={dialogError} />}
        </Stack>
    );
}
