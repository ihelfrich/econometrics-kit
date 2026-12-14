/** Open a generated lab project without losing the lab's current state. */
export function connectLabConsole({
  open,
  download,
  status,
  ready,
  project,
  filename,
}) {
  let busy = false;
  const update = () => {
    open.disabled = download.disabled = busy || !ready();
  };
  open.addEventListener("click", async () => {
    if (busy || !ready()) return;
    const next = window.open("", "_blank");
    if (!next) {
      status.textContent =
        "The browser blocked a new tab. Download the project ZIP and open it in Console.";
      return;
    }
    busy = true;
    update();
    status.textContent = "Preparing the current data and script…";
    try {
      const { bytes, stageConsoleHandoff } = await project();
      const token = await stageConsoleHandoff(bytes);
      next.location.href = new URL(
        `../../Console/?lab-project=${encodeURIComponent(token)}`,
        location.href,
      ).href;
      status.textContent =
        "Opened the current project in Console. Run the script there; this lab stays open.";
    } catch (error) {
      next.close();
      status.textContent = `The project could not open: ${error.message}. Download the ZIP instead.`;
    } finally {
      busy = false;
      update();
    }
  });
  download.addEventListener("click", async () => {
    if (busy || !ready()) return;
    busy = true;
    update();
    status.textContent = "Preparing the project ZIP…";
    try {
      const { bytes } = await project();
      const url = URL.createObjectURL(
        new Blob([bytes], { type: "application/zip" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      status.textContent =
        "Downloaded the current data and analysis script. Open the ZIP in Console to continue later.";
    } catch (error) {
      status.textContent = `The project ZIP could not be made: ${error.message}`;
    } finally {
      busy = false;
      update();
    }
  });
  update();
  return update;
}
