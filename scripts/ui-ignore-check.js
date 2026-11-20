(async () => {
  const $ = id => document.getElementById(id);
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const wait = async predicate => {
    const start = performance.now();
    while (!predicate()) {
      if (performance.now() - start > 20000) throw new Error("Ignore UI timed out");
      await new Promise(resolve => setTimeout(resolve, 20));
    }
  };
  assert($("roots").textContent.includes("FileContentSearch-demo-"), "Requires isolated demo data");
  await wait(() => !$("refresh").disabled);
  const search = async count => {
    $("query").value = "folder-ignore-ui-token";
    $("query").dispatchEvent(new InputEvent("input", { bubbles: true }));
    await wait(() => $("count").textContent === count + " 个文件");
  };
  // Add four synthetic files under .venv, nested/.VENV, .cache and .venv-backup first.
  await search(4);
  const fetch = window.fetch.bind(window);
  let held = null;
  let calls = 0;
  window.fetch = (resource, options) => {
    if (String(resource).endsWith("/set_ignored_folders")) {
      calls++;
      if (held) return new Promise((resolve, reject) => {
        held.release = () => { held = null; fetch(resource, options).then(resolve, reject); };
        held.fail = () => {
          held = null;
          resolve(new Response(JSON.stringify("合成忽略提交失败"), { headers: { "Tauri-Response": "error", "Content-Type": "application/json" } }));
        };
      });
    }
    return fetch(resource, options);
  };
  try {
    $("ignored-folders").click();
    assert($("ignored-dialog").open && document.activeElement === $("ignored-names"), "Editor opens with keyboard focus");
    $("ignored-names").value = "C:\\cache"; $("ignored-save").click();
    assert($("ignored-dialog").open && calls === 0 && $("ignored-notice").textContent.includes("请输入名称"), "Reject paths before submission");
    $("ignored-close").click();
    assert(calls === 0, "Cancel must not save");
    held = {};
    $("ignored-folders").click(); $("ignored-names").value = " .VENV \n.venv\n\n.cache"; $("ignored-save").click();
    await wait(() => held?.release);
    assert(!$("ignored-dialog").open, "Saving must not keep the page modal");
    $("query").focus();
    let frames = 0;
    const start = performance.now();
    while (performance.now() - start < 1200) { await new Promise(requestAnimationFrame); frames++; }
    assert(frames > 5 && document.activeElement === $("query") && !$("query").disabled, "Page stays responsive while submitting");
    assert($("ignored-folders").disabled && $("types").disabled && $("refresh").disabled && $("rebuild").disabled, "Polling must not allow duplicate submissions");
    held.release();
    await wait(() => !$("ignored-folders").disabled && !$("refresh").disabled);
    await search(1);
    $("ignored-folders").click();
    assert($("ignored-names").value === ".venv\n.cache", "Names retain leading dots and are deduplicated");
    $("ignored-close").click();
    held = {};
    $("ignored-folders").click(); $("ignored-names").value = ".venv"; $("ignored-save").click();
    await wait(() => held?.fail); held.fail();
    await wait(() => !$("ignored-folders").disabled);
    assert($("notice").textContent.includes("合成忽略提交失败"), "Failure is visible");
    $("ignored-folders").click();
    assert($("ignored-names").value === ".venv", "Failed draft survives reopening");
    $("ignored-save").click();
    await wait(() => !$("ignored-folders").disabled && !$("refresh").disabled);
    await search(2);
    $("ignored-folders").click(); $("ignored-names").value = ""; $("ignored-save").click();
    await wait(() => !$("ignored-folders").disabled && !$("refresh").disabled);
    await search(4);
    return { hiddenFolderCleanup: "passed", removeAndClear: "passed", failureRetry: "passed", framesWhilePending: frames };
  } finally { window.fetch = fetch; }
})();
