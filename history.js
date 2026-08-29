(() => {
    const API_URL = "http://129.151.175.60:8001/api/price-history";
    const params = new URLSearchParams(location.search);
    const plid = params.get("plid");

    const $ = (id) => document.getElementById(id);
    const fmtPrice = (v) => v == null ? "-" : `R${Math.round(v)}`;
    const fmtDate = (ts) => new Date(ts).toLocaleDateString();

    const showLoading = () => {
        $("loading").style.display = "block";
        $("error").style.display = "none";
    };
    const showError = (msg) => {
        $("loading").style.display = "none";
        $("content").style.display = "none";
        const error = $("error");
        error.textContent = msg;
        error.style.display = "block";
    };
    const showContent = (data) => {
        $("loading").style.display = "none";
        $("error").style.display = "none";
        $("content").style.display = "block";
        $("title").textContent = data.name;
        $("plid").textContent = `${data.plid} - last fetched ${new Date(data.last_fetched).toLocaleString()}`;
        $("stat-current").textContent = fmtPrice(data.latest ? data.latest.current_price : null);
        $("stat-min").textContent = fmtPrice(data.min_price);
        $("stat-max").textContent = fmtPrice(data.max_price);
        $("stat-count").textContent = data.count;
        $("takealot-link").href = data.takealot_url;
        $("serval-link").href = data.serval_url;
        drawChart(data.points);
    };

    const fetchHistory = async (refresh) => {
        showLoading();
        $("refresh-btn").disabled = true;
        $("message").textContent = refresh ? "Refreshing from Serval, this can take a moment..." : "Fetching price history...";
        try {
            const url = `https://www.takealot.com/p/${plid}`;
            const resp = await fetch(`${API_URL}?url=${encodeURIComponent(url)}${refresh ? "&refresh=true" : ""}`);
            if (!resp.ok) {
                const err = await resp.json().catch(() => null);
                const detail = err && err.detail ? (Array.isArray(err.detail) ? err.detail[0].msg : err.detail) : `HTTP ${resp.status}`;
                throw new Error(detail);
            }
            const data = await resp.json();
            showContent(data);
        } catch (e) {
            showError(`Failed to load price history: ${e.message}`);
        } finally {
            $("refresh-btn").disabled = false;
        }
    };

    const drawChart = (points) => {
        const canvas = $("chart");
        const dpr = window.devicePixelRatio || 1;
        const cssWidth = canvas.clientWidth;
        const cssHeight = canvas.clientHeight;
        canvas.width = cssWidth * dpr;
        canvas.height = cssHeight * dpr;
        const ctx = canvas.getContext("2d");
        ctx.scale(dpr, dpr);

        const padL = 70, padR = 16, padT = 16, padB = 40;
        const w = cssWidth - padL - padR;
        const h = cssHeight - padT - padB;

        const data = points
            .filter(p => p.current_price != null)
            .sort((a, b) => a.ts - b.ts);
        if (data.length < 2) {
            ctx.fillStyle = "#aaa";
            ctx.font = "15px sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("Not enough price points yet", cssWidth / 2, cssHeight / 2);
            return;
        }

        const ts = data.map(p => p.ts);
        const prices = data.map(p => p.current_price);
        const tMin = ts[0], tMax = ts[ts.length - 1];
        const pMin = Math.min(...prices), pMax = Math.max(...prices);
        const pPad = (pMax - pMin) * 0.08 || 1;
        const pLow = pMin - pPad, pHigh = pMax + pPad;

        const x = (tsv) => padL + ((tsv - tMin) / (tMax - tMin)) * w;
        const y = (pv) => padT + (1 - (pv - pLow) / (pHigh - pLow)) * h;

        ctx.clearRect(0, 0, cssWidth, cssHeight);
        ctx.font = "12px sans-serif";
        ctx.textBaseline = "middle";

        ctx.strokeStyle = "#444";
        ctx.lineWidth = 1;
        const steps = 5;
        for (let i = 0; i <= steps; i++) {
            const pv = pLow + (i / steps) * (pHigh - pLow);
            const yv = y(pv);
            ctx.beginPath();
            ctx.moveTo(padL, yv);
            ctx.lineTo(cssWidth - padR, yv);
            ctx.stroke();
            ctx.fillStyle = "#aaa";
            ctx.textAlign = "right";
            ctx.fillText(`R${pv.toFixed(0)}`, padL - 8, yv);
        }

        const yearMs = 365 * 24 * 3600 * 1000;
        const tickMs = Math.max(yearMs / 4, (tMax - tMin) / 6);
        ctx.textAlign = "center";
        for (let t = tMin; t <= tMax; t += tickMs) {
            const xv = x(t);
            if (xv < padL || xv > cssWidth - padR) continue;
            ctx.fillStyle = "#aaa";
            ctx.fillText(new Date(t).toLocaleDateString(undefined, { month: "short", year: "2-digit" }), xv, cssHeight - padB + 20);
        }

        ctx.beginPath();
        ctx.moveTo(x(ts[0]), y(prices[0]));
        for (let i = 1; i < data.length; i++) {
            ctx.lineTo(x(ts[i]), y(prices[i]));
        }
        ctx.strokeStyle = "#4caf50";
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.lineTo(x(ts[ts.length - 1]), padT + h);
        ctx.lineTo(x(ts[0]), padT + h);
        ctx.closePath();
        const grad = ctx.createLinearGradient(0, padT, 0, padT + h);
        grad.addColorStop(0, "rgba(76,175,80,0.3)");
        grad.addColorStop(1, "rgba(76,175,80,0)");
        ctx.fillStyle = grad;
        ctx.fill();

        const li = data.length - 1;
        ctx.fillStyle = "#4caf50";
        ctx.beginPath();
        ctx.arc(x(ts[li]), y(prices[li]), 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.textAlign = "left";
        ctx.font = "bold 13px sans-serif";
        ctx.fillText(`R${prices[li].toFixed(2)}`, x(ts[li]) + 8, y(prices[li]) - 10);
        ctx.font = "11px sans-serif";
        ctx.fillStyle = "#aaa";
        ctx.fillText(fmtDate(ts[li]), x(ts[li]) + 8, y(prices[li]) + 6);
    };

    document.addEventListener("DOMContentLoaded", () => {
        if (!plid) {
            showError("No product id specified. Open a Takealot product page and click the tracker button.");
            return;
        }
        $("refresh-btn").addEventListener("click", () => fetchHistory(true));
        window.addEventListener("resize", () => {
            if ($("content").style.display !== "none") {
                fetchHistory(false);
            }
        });
        fetchHistory(false);
    });
})();
