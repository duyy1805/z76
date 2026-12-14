import { useState } from "react";
import {
    Alert, Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Divider,
    FormControlLabel, IconButton, List, ListItemButton, ListItemText, Paper, Stack, Tab, Tabs, TextField, Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import { dnttRequest } from "../../lib/api";
import { errorMessage, paymentRoles } from "../../utils/dntt";
import useDnttData from "./useDnttData";

function CatalogPanel({ kind, catalog, refresh, loading }) {
    const isContent = kind === "content";
    const title = isContent ? "Nội dung thanh toán" : "Loại tài liệu";
    const rows = isContent ? catalog.contents : catalog.types;
    const [selected, setSelected] = useState(null);
    const [filter, setFilter] = useState("");
    const [form, setForm] = useState(null);
    const [picker, setPicker] = useState(null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const current = rows.find((row) => row.id === selected);
    const assigned = new Set(catalog.mappings.filter((mapping) => mapping.contentId === selected).map((mapping) => mapping.typeId));
    const matches = (name, input) => name.toLocaleLowerCase("vi").includes(input.trim().toLocaleLowerCase("vi"));
    const options = picker ? catalog.types.filter((type) => type.active && !assigned.has(type.id) && matches(type.name, picker.filter)) : [];

    async function run(path, method, data, update) {
        setError("");
        setBusy(true);
        try {
            const result = await dnttRequest(path, { method, data });
            update?.(result);
            refresh();
        } catch (failure) {
            setError(errorMessage(failure));
        } finally {
            setBusy(false);
        }
    }

    function updateMappings(typeIds, update) {
        return run("/catalog/content/" + selected + "/requirements", "put", { typeIds }, update);
    }

    return (
        <Stack spacing={1.5}>
            {!form && !picker && error && <Alert severity="error">{error}</Alert>}
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "minmax(260px, 2fr) minmax(0, 3fr)" }, gap: 2 }}>
                <Paper variant="outlined" sx={{ p: 1.5, minWidth: 0 }}>
                    <Stack spacing={1}>
                        <Stack direction="row" gap={1} justifyContent="space-between" alignItems="center">
                            <Typography variant="h6">{title}</Typography>
                            <Button startIcon={<AddIcon />} variant="outlined" size="small" disabled={busy}
                                onClick={() => { setError(""); setForm({ name: "", active: true }); }}>Thêm</Button>
                        </Stack>
                        <TextField size="small" label="Tìm trong danh mục" value={filter} onChange={(event) => setFilter(event.target.value)} />
                        <List dense disablePadding sx={{ maxHeight: 440, overflowY: "auto" }}>
                            {rows.filter((row) => matches(row.name, filter)).map((row) => (
                                <ListItemButton key={row.id} selected={selected === row.id} onClick={() => setSelected(row.id)}>
                                    <ListItemText primary={row.name} />
                                    {!row.active && <Chip size="small" label="Ngừng dùng" />}
                                </ListItemButton>
                            ))}
                        </List>
                    </Stack>
                </Paper>
                <Paper variant="outlined" sx={{ p: 1.5, minWidth: 0 }}>
                    {current ? (
                        <Stack spacing={1.25}>
                            <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                                <Typography variant="h6" sx={{ overflowWrap: "anywhere" }}>{current.name}</Typography>
                                <IconButton aria-label="Sửa danh mục" onClick={() => { setError(""); setForm(current); }}>
                                    <EditOutlinedIcon />
                                </IconButton>
                            </Stack>
                            <Chip size="small" color={current.active ? "success" : "default"} sx={{ alignSelf: "flex-start" }}
                                label={current.active ? "Đang dùng" : "Ngừng dùng"} />
                            {isContent && <>
                                <Divider />
                                <Typography variant="subtitle2">Loại tài liệu bắt buộc</Typography>
                                <Stack spacing={0.5}>
                                    {catalog.types.filter((type) => assigned.has(type.id)).map((type) => (
                                        <Stack direction="row" alignItems="center" justifyContent="space-between" key={type.id}>
                                            <Typography variant="body2">{type.name}{!type.active ? " · Ngừng dùng" : ""}</Typography>
                                            <IconButton size="small" aria-label={"Gỡ " + type.name} disabled={busy || loading}
                                                onClick={() => updateMappings([...assigned].filter((id) => id !== type.id))}>
                                                <CloseIcon fontSize="small" />
                                            </IconButton>
                                        </Stack>
                                    ))}
                                </Stack>
                                <Box><Button startIcon={<AddIcon />} size="small" variant="outlined" disabled={busy || loading}
                                    onClick={() => { setError(""); setPicker({ filter: "", checked: [] }); }}>Thêm loại tài liệu</Button></Box>
                            </>}
                        </Stack>
                    ) : <Typography color="text.secondary" variant="body2">Chọn một mục trong danh mục</Typography>}
                </Paper>
            </Box>
            {form && <Dialog open onClose={() => !busy && setForm(null)} fullWidth maxWidth="xs">
                <Box component="form" onSubmit={(event) => {
                    event.preventDefault();
                    run("/catalog/" + kind + (form.id ? "/" + form.id : ""), form.id ? "put" : "post", form,
                        (result) => { setSelected(result.id); setForm(null); });
                }}>
                    <DialogTitle>{form.id ? "Sửa danh mục" : "Thêm danh mục"}</DialogTitle>
                    <DialogContent>
                        <Stack spacing={1} sx={{ pt: 1 }}>
                            {error && <Alert severity="error">{error}</Alert>}
                            <TextField required size="small" label={title} value={form.name} slotProps={{ htmlInput: { maxLength: 200 } }}
                                onChange={(event) => setForm({ ...form, name: event.target.value })} />
                            {form.id && <FormControlLabel label="Đang dùng" control={<Checkbox checked={form.active}
                                onChange={(event) => setForm({ ...form, active: event.target.checked })} />} />}
                        </Stack>
                    </DialogContent>
                    <DialogActions><Button onClick={() => setForm(null)} disabled={busy}>Hủy</Button>
                        <Button variant="contained" type="submit" disabled={busy || loading}>Lưu</Button></DialogActions>
                </Box>
            </Dialog>}
            {picker && <Dialog open onClose={() => !busy && setPicker(null)} fullWidth maxWidth="sm">
                <DialogTitle>Thêm loại tài liệu</DialogTitle>
                <DialogContent>
                    <Stack spacing={1.25} sx={{ pt: 1 }}>
                        {error && <Alert severity="error">{error}</Alert>}
                        <TextField size="small" autoFocus label="Tìm loại tài liệu" value={picker.filter}
                            onChange={(event) => setPicker({ ...picker, filter: event.target.value })} />
                        <Stack sx={{ maxHeight: 360, overflowY: "auto", pl: 1 }}>
                            {options.map((type) => <FormControlLabel key={type.id} label={type.name}
                                control={<Checkbox checked={picker.checked.includes(type.id)}
                                    onChange={(event) => setPicker({ ...picker, checked: event.target.checked
                                        ? [...picker.checked, type.id] : picker.checked.filter((id) => id !== type.id) })} />} />)}
                            {!options.length && <Typography variant="body2" color="text.secondary">Không có loại tài liệu phù hợp</Typography>}
                        </Stack>
                    </Stack>
                </DialogContent>
                <DialogActions><Button onClick={() => setPicker(null)} disabled={busy}>Hủy</Button>
                    <Button variant="contained" disabled={busy || loading || !picker.checked.length}
                        onClick={() => updateMappings([...assigned, ...picker.checked], () => setPicker(null))}>
                        Thêm {picker.checked.length || ""}
                    </Button></DialogActions>
            </Dialog>}
        </Stack>
    );
}

function AccountPanel({ session }) {
    const [search, setSearch] = useState("");
    const [query, setQuery] = useState("");
    const [selected, setSelected] = useState(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const accounts = useDnttData(query ? "/accounts" : null, { q: query });
    const settings = useDnttData("/settings");
    const account = accounts.data?.find((item) => item.id === selected);

    async function save(path, data) {
        setBusy(true);
        setError("");
        try {
            await dnttRequest(path, { method: "put", data });
            accounts.refresh();
            settings.refresh();
        } catch (failure) {
            setError(errorMessage(failure));
        } finally {
            setBusy(false);
        }
    }

    const locked = busy || accounts.loading || settings.loading;

    return (
        <Stack spacing={1.5}>
            {(error || settings.error || accounts.error) && <Alert severity="error">{error || settings.error || accounts.error}</Alert>}
            <Paper variant="outlined" sx={{ p: 1.5 }}>
                <Stack direction={{ xs: "column", sm: "row" }} gap={1} alignItems={{ sm: "center" }} justifyContent="space-between">
                    <Box>
                        <Typography variant="h6">Nhân viên phụ trách mặc định</Typography>
                        <Typography variant="body2" color="text.secondary">
                            {settings.data?.reviewerId ? (settings.data.name || "ID " + settings.data.reviewerId) : "Chưa cấu hình"}
                        </Typography>
                    </Box>
                    {account && <Button size="small" variant="outlined" disabled={locked || settings.data?.reviewerId === account.id}
                        onClick={() => save("/settings", { reviewerId: account.id })}>Đặt {account.username} làm người phụ trách</Button>}
                </Stack>
            </Paper>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "minmax(260px, 2fr) minmax(0,3fr)" }, gap: 2 }}>
                <Paper variant="outlined" sx={{ p: 1.5 }}>
                    <Stack spacing={1}>
                        <Typography variant="h6">Tài khoản ERP</Typography>
                        <Stack component="form" direction="row" gap={1} onSubmit={(event) => {
                            event.preventDefault();
                            setSelected(null);
                            if (search.trim() === query) accounts.refresh();
                            setQuery(search.trim());
                        }}>
                            <TextField size="small" fullWidth label="Tên hoặc tài khoản" value={search}
                                onChange={(event) => setSearch(event.target.value)} />
                            <Button type="submit" variant="outlined">Tìm</Button>
                        </Stack>
                        <List dense disablePadding sx={{ maxHeight: 440, overflowY: "auto" }}>
                            {(accounts.data || []).map((item) => <ListItemButton key={item.id} selected={selected === item.id}
                                onClick={() => setSelected(item.id)}><ListItemText primary={item.name} secondary={item.username} /></ListItemButton>)}
                            {!accounts.loading && accounts.data?.length === 0 && <Typography variant="body2">Không tìm thấy tài khoản</Typography>}
                        </List>
                    </Stack>
                </Paper>
                <Paper variant="outlined" sx={{ p: 1.5 }}>
                    <Typography variant="h6">{account ? "Quyền của " + account.username : "Quyền Đề nghị thanh toán"}</Typography>
                    {account ? <Stack sx={{ pl: 1 }}>
                        {Object.entries(paymentRoles).map(([code, name]) => (
                            <FormControlLabel key={code} label={name} control={<Checkbox checked={account.codes.includes(code)}
                                disabled={locked} onChange={(event) => save("/accounts/" + account.id, { code, granted: event.target.checked })} />} />
                        ))}
                        {account.id === session.id && <Typography variant="caption" color="text.secondary">Tài khoản đang đăng nhập</Typography>}
                    </Stack> : <Typography variant="body2" color="text.secondary">Chọn một tài khoản để gán hoặc bỏ quyền</Typography>}
                </Paper>
            </Box>
        </Stack>
    );
}

export default function DnttAdmin({ session, catalog, refreshCatalog, catalogLoading }) {
    const [tab, setTab] = useState("content");
    return <Stack spacing={2}>
        <Typography variant="h5">Quản trị đề nghị thanh toán</Typography>
        <Tabs value={tab} onChange={(_, value) => setTab(value)} variant="scrollable" allowScrollButtonsMobile>
            <Tab value="content" label="Nội dung thanh toán" />
            <Tab value="type" label="Loại tài liệu" />
            {session.admin && <Tab value="accounts" label="Phân quyền và cấu hình" />}
        </Tabs>
        {tab === "accounts" ? <AccountPanel session={session} />
            : <CatalogPanel key={tab} kind={tab} catalog={catalog} refresh={refreshCatalog} loading={catalogLoading} />}
    </Stack>;
}
