function getReadableText() {
  const article = document.querySelector('article');
  const source = article ? article.innerText : document.body.innerText;
  return (source || '').replace(/\s+/g, ' ').trim().slice(0, 10000);
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'extract-page') {
    sendResponse({
      title: document.title,
      url: location.href,
      text: getReadableText()
    });
  }

  if (message.type === 'get-selection') {
    sendResponse({
      selectedText: window.getSelection()?.toString() || '',
      title: document.title,
      url: location.href
    });
  }

  return true;
});
