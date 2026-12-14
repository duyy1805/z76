import { useEffect, useState } from "react";
import { dnttRequest } from "../../lib/api";
import { useAuth } from "../../store/useAuth";
import { errorMessage } from "../../utils/dntt";

export default function useDnttData(path, params) {
    const { token } = useAuth();
    const [result, setResult] = useState(null);
    const [version, setVersion] = useState(0);
    const query = JSON.stringify(params || {});
    useEffect(() => {
        if (!path || !token) return undefined;
        const abort = new AbortController();
        dnttRequest(path, { params: JSON.parse(query), signal: abort.signal, token })
            .then((data) => { if (!abort.signal.aborted) setResult({ path, query, version, token, data }); })
            .catch((error) => {
                if (!abort.signal.aborted) setResult({ path, query, version, token, error: errorMessage(error) });
            });
        return () => abort.abort();
    }, [path, query, version, token]);
    const current = path && path === result?.path && query === result.query && token === result.token ? result : null;
    return { data: current?.data, error: current?.error, loading: Boolean(path && version !== current?.version),
        refresh: () => setVersion((previous) => previous + 1) };
}
