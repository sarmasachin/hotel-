export function startClientPoll(load: () => void | Promise<unknown>, ms?: number) {
  const run = () => {
    void load();
  };
  const start = window.setTimeout(run, 0);
  if (!ms) {
    return () => window.clearTimeout(start);
  }
  const tick = window.setInterval(run, ms);
  return () => {
    window.clearTimeout(start);
    window.clearInterval(tick);
  };
}
