function db() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open("xuong-phim-shorts", 1);
    r.onupgradeneeded = () =>
      r.result.createObjectStore("videos", { keyPath: "id" });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
export async function run(action, key) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(
      "videos",
      action === "getAll" ? "readonly" : "readwrite",
    );
    const req = tx.objectStore("videos")[action](key);
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = () => reject(tx.error);
    d.close();
  });
}
export async function saveVideo(q, blob, subs, brand) {
  const title = q.mode === "math" ? "Can you solve " + q.eq + "?" : q.lines[0];
  const tags = {
    math: "#QuickMath #BrainTeaser",
    memory: "#MemoryTest #BrainGames",
    grid: "#OddOneOut #VisualQuiz",
    story: "#ShortStory",
  };
  await run("add", {
    id: crypto.randomUUID(),
    created: Date.now(),
    brand: brand.trim() || "Studio",
    mode: q.mode,
    title,
    caption: title + " " + tags[q.mode],
    blob,
    subs,
    seconds: q.total / 25,
    state: "review",
    platforms: [],
    when: "",
    stats: {},
  });
}
