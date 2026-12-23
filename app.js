const $ = (s) => document.querySelector(s);
async function api(path, data) {
  const r = await fetch("/" + path, {
    method: "POST",
    headers: { "X-Lore": $("meta[name=key]").content },
    body: JSON.stringify(data),
  });
  if (!r.ok) throw Error("Check your fields and connection.");
  return r.json();
}
function make(tag, value) {
  let e = document.createElement(tag);
  e.textContent = value;
  return e;
}
let serial = 0;
async function list() {
  let current = ++serial;
  $("#mode").textContent = "Searching…";
  try {
    let { mode, rows } = await api("find", {
      q: $("#search input").value.trim(),
    });
    if (current !== serial) return;
    $("#mode").textContent = mode + " / " + rows.length + " shown";
    $("main").replaceChildren();
    if (!rows.length)
      $("main").append(
        make("p", "Nothing here yet. Save a link or try another phrase."),
      );
    for (let row of rows) {
      let article = make("article", ""),
        link = make("a", row.title),
        line = make("section", "");
      link.href = row.url;
      link.rel = "noreferrer";
      link.target = "_blank";
      let remove = make("button", "Forget"),
        related = make("button", "Related ↗");
      related.onclick = () => {
        $("#search input").value = row.title;
        list();
      };
      remove.onclick = async () => {
        if (confirm("Forget this memory?")) {
          try {
            await api("delete", { id: row.id });
            await list();
          } catch {
            $("#mode").textContent =
              "Could not delete. Your entry may still be saved.";
          }
        }
      };
      line.append(
        make(
          "small",
          new URL(row.url).hostname +
            " / " +
            row.created.slice(0, 10) +
            (row.indexed ? "" : " / keyword only"),
        ),
        related,
        remove,
      );
      article.append(link, make("p", row.note), line);
      $("main").append(article);
    }
  } catch {
    $("#mode").textContent = "Index unavailable. Restart Lore and reload.";
  }
}
$("#search").onsubmit = (e) => {
  e.preventDefault();
  list();
};
$("#add").onclick = () => $("dialog").showModal();
$("#cancel").onclick = () => $("dialog").close();
$("#entry").onsubmit = async (e) => {
  e.preventDefault();
  $("output").textContent = "Saving…";
  try {
    await api("save", Object.fromEntries(new FormData(e.target)));
    e.target.reset();
    $("dialog").close();
    $("output").textContent = "";
    $("#search").reset();
    list();
  } catch {
    $("output").textContent =
      "Use an HTTP or HTTPS link without login details.";
  }
};
if (location.hash) {
  let params = new URLSearchParams(location.hash.slice(1));
  history.replaceState(null, "", "/");
  for (let k of ["url", "title"])
    $("#entry").elements[k].value = params.get(k) || "";
  $("#add").click();
}
list();
