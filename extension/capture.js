chrome.action.onClicked.addListener((tab) => {
  if (!/^https?:/.test(tab.url)) return;
  const params = new URLSearchParams({
    title: tab.title.slice(0, 180),
    url: tab.url,
  });
  chrome.tabs.create({ url: "http://127.0.0.1:7421/#" + params });
});
