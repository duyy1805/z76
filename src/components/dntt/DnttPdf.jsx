import { useEffect, useRef, useState } from "react";
import { Alert, Box, Button, CircularProgress, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist/legacy/build/pdf.mjs";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import { dnttRequest } from "../../lib/api";
import { displayDate, errorMessage } from "../../utils/dntt";

GlobalWorkerOptions.workerSrc = workerUrl;
const tools = { draw: "Vẽ nét", box: "Khung vuông", mark: "Tô sáng", text: "Văn bản" };

function Shape({ note, width, height }) {
    const [first, second] = note.points;
    const x = first[0] * width;
    const y = first[1] * height;
    if (note.kind === "text") return <text x={x} y={y} fill="#9b2226" fontWeight="700" fontSize={Math.max(14, width / 55)}>{note.text}</text>;
    if (!second) return <circle cx={x} cy={y} r="2" fill="#b42318" />;
    if (note.kind === "draw") return <polyline points={note.points.map(([px, py]) => [px * width, py * height].join(",")).join(" ")}
        fill="none" stroke="#b42318" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />;
    const x2 = second[0] * width;
    const y2 = second[1] * height;
    return <rect x={Math.min(x, x2)} y={Math.min(y, y2)} width={Math.abs(x2 - x)} height={Math.abs(y2 - y)}
        fill={note.kind === "mark" ? "#ffdd0080" : "none"} stroke={note.kind === "box" ? "#b42318" : "none"}
        strokeWidth="2" vectorEffect="non-scaling-stroke" />;
}

export default function DnttPdf({ path, version, editable, busy, onSave }) {
    const [pdf, setPdf] = useState(null);
    const [page, setPage] = useState(1);
    const [dimensions, setDimensions] = useState(null);
    const [error, setError] = useState("");
    const [tool, setTool] = useState("box");
    const [draft, setDraft] = useState(null);
    const [comment, setComment] = useState("");
    const [saving, setSaving] = useState(false);
    const canvas = useRef(null);
    const drawing = useRef(null);

    useEffect(() => {
        const abort = new AbortController();
        let loading;
        dnttRequest(path, { signal: abort.signal, binary: true }).then(async (data) => {
            if (abort.signal.aborted) return;
            loading = getDocument({ data, isEvalSupported: false, enableXfa: false, useWasm: false });
            const document = await loading.promise;
            if (!abort.signal.aborted) setPdf(document);
        }).catch((failure) => {
            if (!abort.signal.aborted) setError(errorMessage(failure));
        });
        return () => { abort.abort(); loading?.destroy().catch(() => {}); };
    }, [path]);

    useEffect(() => {
        if (!pdf) return undefined;
        let cancelled = false;
        let render;
        pdf.getPage(page).then((current) => {
            if (cancelled) return null;
            const original = current.getViewport({ scale: 1 });
            const viewport = current.getViewport({ scale: Math.min(2, 1400 / Math.max(original.width, original.height)) });
            const target = canvas.current;
            target.width = Math.ceil(viewport.width);
            target.height = Math.ceil(viewport.height);
            render = current.render({ canvasContext: target.getContext("2d"), viewport });
            return render.promise.then(() => {
                if (!cancelled) setDimensions({ width: target.width, height: target.height, page });
            });
        }).catch((failure) => {
            if (!cancelled) setError(errorMessage(failure));
        });
        return () => { cancelled = true; render?.cancel(); };
    }, [pdf, page]);

    const notes = version.annotations.filter((note) => note.page === page);

    function point(event) {
        const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
        const clamp = (value) => Math.min(1, Math.max(0, value));
        return [clamp((event.clientX - left) / width), clamp((event.clientY - top) / height)];
    }

    function start(event) {
        if (!editable || busy || saving || event.button !== 0) return;
        const startPoint = point(event);
        const next = { kind: tool, points: [startPoint], page };
        setDraft(next);
        if (tool !== "text") {
            event.currentTarget.setPointerCapture(event.pointerId);
            drawing.current = next;
        }
    }

    function move(event) {
        const current = drawing.current;
        if (!current) return;
        const nextPoint = point(event);
        const points = current.kind === "draw" ? [...current.points.slice(0, 299), nextPoint] : [current.points[0], nextPoint];
        drawing.current = { ...current, points };
        setDraft(drawing.current);
    }

    function end(event) {
        if (!drawing.current) return;
        move(event);
        drawing.current = null;
    }

    function showPage(next) {
        setDraft(null);
        setComment("");
        setPage(next);
    }

    async function save() {
        setSaving(true);
        try {
            const success = await onSave({ ...draft, text: draft.kind === "text" ? comment.trim() : undefined });
            if (success) {
                setDraft(null);
                setComment("");
            }
        } finally {
            setSaving(false);
        }
    }

    return (
        <Stack spacing={1}>
            {error && <Alert severity="error">{error}</Alert>}
            {!error && !pdf && <CircularProgress size={22} />}
            {pdf && (
                <Stack direction="row" gap={0.75} flexWrap="wrap" alignItems="center">
                    <Button size="small" onClick={() => showPage(page - 1)} disabled={page <= 1 || saving}>Trang trước</Button>
                    <Typography variant="body2">{page} / {pdf.numPages}</Typography>
                    <Button size="small" onClick={() => showPage(page + 1)} disabled={page >= pdf.numPages || saving}>Trang sau</Button>
                </Stack>
            )}
            {editable && pdf && (
                <Stack direction={{ xs: "column", sm: "row" }} gap={1} alignItems={{ sm: "center" }}>
                    <TextField size="small" select label="Công cụ PDF" value={tool} sx={{ minWidth: 130 }}
                        onChange={(event) => { setTool(event.target.value); setDraft(null); setComment(""); }}>
                        {Object.entries(tools).map(([id, label]) => <MenuItem key={id} value={id}>{label}</MenuItem>)}
                    </TextField>
                    {draft?.kind === "text" && <TextField size="small" label="Nội dung ghi chú" value={comment}
                        onChange={(event) => setComment(event.target.value)} slotProps={{ htmlInput: { maxLength: 300 } }} />}
                    <Button size="small" variant="outlined" onClick={save}
                        disabled={busy || saving || !draft || (draft.kind === "text" ? !comment.trim() : draft.points.length < 2)}>
                        Lưu chú thích
                    </Button>
                </Stack>
            )}
            <Box sx={{ position: "relative", lineHeight: 0, bgcolor: "grey.100", borderRadius: 1, overflow: "hidden" }}>
                <canvas ref={canvas} aria-label={"PDF trang " + page} style={{ width: "100%", display: pdf ? "block" : "none" }} />
                {dimensions?.page === page && (
                    <Box component="svg" viewBox={"0 0 " + dimensions.width + " " + dimensions.height}
                        aria-label={"Chú thích trang " + page} onPointerDown={start} onPointerMove={move} onPointerUp={end}
                        onPointerCancel={() => { drawing.current = null; setDraft(null); }}
                        sx={{ position: "absolute", inset: 0, width: "100%", height: "100%",
                            touchAction: editable ? "none" : "auto", cursor: editable ? "crosshair" : "default" }}>
                        {notes.map((note) => <Shape key={note.id} {...dimensions} note={note} />)}
                        {draft && <Shape {...dimensions} note={{ ...draft, text: comment || "•" }} />}
                    </Box>
                )}
            </Box>
            {notes.map((note) => (
                <Typography variant="caption" key={note.id} color="text.secondary">
                    {note.author} · {displayDate(note.createdAt)} · {note.text || tools[note.kind]}
                </Typography>
            ))}
        </Stack>
    );
}
