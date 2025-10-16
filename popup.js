// popup.js
const scrapeBtn = document.getElementById('scrapeBtn');
const copyBtn = document.getElementById('copyBtn');
const sendBtn = document.getElementById('sendBtn');

const fields = ['title','image','description','categories','author','meta_title','meta_keywords','meta_description','slug'];

function setInputs(data){
  fields.forEach(f=>{
    const el = document.getElementById(f);
    if(el) el.value = data[f] || '';
  });
}

// Scrape current active tab by sending message to content script
scrapeBtn.addEventListener('click', async ()=>{
  const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
  chrome.tabs.sendMessage(tab.id, {action: 'scrape'}, (response) => {
    if(chrome.runtime.lastError){
      document.getElementById('status').innerText = 'Error: ' + chrome.runtime.lastError.message;
      return;
    }
    if(response && response.data){
      setInputs(response.data);
      document.getElementById('status').innerText = 'Scraped data from page.';
    } else {
      document.getElementById('status').innerText = 'No data found on this page.';
    }
  });
});

// Copy to storage (buffer)
copyBtn.addEventListener('click', async ()=>{
  const obj = {};
  fields.forEach(f => obj[f] = document.getElementById(f).value);
  await chrome.storage.local.set({blogBuffer: obj});
  document.getElementById('status').innerText = 'Data copied to buffer.';
});

// Send autofill command to admin page (active tab)
sendBtn.addEventListener('click', async ()=>{
  const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
  // Retrieve buffer or current popup inputs
  chrome.storage.local.get('blogBuffer', (res)=>{
    const data = res.blogBuffer || {}; // fallback to popup fields if needed
    fields.forEach(f=>{
      if(!data[f]) data[f] = document.getElementById(f).value || '';
    });

    chrome.tabs.sendMessage(tab.id, {action: 'autofill', data}, (resp)=>{
      if(chrome.runtime.lastError){
        document.getElementById('status').innerText = 'Error: ' + chrome.runtime.lastError.message;
        return;
      }
      document.getElementById('status').innerText = resp && resp.status ? resp.status : 'Autofill command sent.';
    });
  });
});
