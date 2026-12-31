// Keldysh Desktop 1.0. The host provides an isolated parent and a fixed JSON-RPC bridge.
const keldysh = (() => {
  let seq = 0;
  const pending = new Map();
  function request(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++seq;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(Error("Request timed out. Check history before retrying."));
      }, 150000);
      pending.set(id, msg => {
        clearTimeout(timer);
        msg.error ? reject(Error(msg.error.message)) : resolve(msg.result);
      });
      parent.postMessage({ jsonrpc: "2.0", id, method, params }, "*");
    });
  }
  function notify(method, params = {}) {
    parent.postMessage({ jsonrpc: "2.0", method, params }, "*");
  }
  function theme(context) {
    document.documentElement.dataset.theme = context.theme;
  }
  addEventListener("message", e => {
    const m = e.data;
    if (e.source !== parent || m?.jsonrpc !== "2.0") return;
    if (m.method === "ui/notifications/host-context-changed") theme(m.params);
    else if (m.method === "ui/resource-teardown") parent.postMessage({ jsonrpc: "2.0", id: m.id, result: {} }, "*");
    else if (m.method) dispatchEvent(new CustomEvent(m.method, { detail: m.params }));
    else {
      pending.get(m.id)?.(m);
      pending.delete(m.id);
    }
  });
  async function start(name) {
    const info = await request("ui/initialize", {
      protocolVersion: "2026-01-26", appInfo: { name, version: "1.0.0" },
      appCapabilities: { experimental: { "app.keldysh.desktop/canvas-v1": {} } }
    });
    theme(info.hostContext);
    notify("ui/notifications/initialized");
    return info;
  }
  return {
    start, request,
    call: (name, args) => request("tools/call", { name, arguments: args }),
    history: () => request("keldysh/history"),
    image: job_id => request("keldysh/image", { job_id }),
    cancel: job_id => request("keldysh/cancel", { job_id }),
    save: canvas => request("keldysh/export", { data: canvas.toDataURL("image/png").split(",")[1] })
  };
})();
