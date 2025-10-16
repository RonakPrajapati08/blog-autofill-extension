// content.js

// =====================
// EDIT THIS: mapping from our data keys to target form input selectors on your admin page.
// Use selector that uniquely targets the input/textarea/select on the add-blog form.
// Example: 'input[name="title"]' or '#title' or 'textarea[name="description"]'
const formMapping = {
  // key: selector
  title: 'input[name="title"]',
  image: 'input[name="image"]',           // if you have a file input you'll need advanced handling
  description: 'textarea[name="description"]',
  categories: 'input[name="categories"]', // if multiple checkboxes or a multi-select, handle below
  author: 'input[name="author"]',
  meta_title: 'input[name="meta_title"]',
  meta_keywords: 'input[name="meta_keywords"]',
  meta_description: 'textarea[name="meta_description"]',
  slug: 'input[name="slug"]'
};
// =====================

function scrapePage(){
  const data = {};
  // 1) Title: prefer og:title then document.title then h1
  const ogTitle = document.querySelector('meta[property="og:title"]')?.content;
  data.title = ogTitle || document.title || document.querySelector('h1')?.innerText?.trim() || '';

  // 2) Image: og:image or first article img
  data.image = document.querySelector('meta[property="og:image"]')?.content ||
               document.querySelector('link[rel="image_src"]')?.href ||
               document.querySelector('article img')?.src || '';

  // 3) Description: meta description or og:description or first paragraph
  data.description = document.querySelector('meta[name="description"]')?.content ||
                     document.querySelector('meta[property="og:description"]')?.content ||
                     document.querySelector('article p')?.innerText?.trim() || '';

  // 4) Categories: maybe present as meta tags or breadcrumb
  let cats = [];
  document.querySelectorAll('meta[property="article:tag"]').forEach(m=>cats.push(m.content));
  if(cats.length === 0){
    // try page elements
    const catEl = document.querySelector('.category, .categories, .post-categories, .tags, .post-tags');
    if(catEl){
      cats = Array.from(catEl.querySelectorAll('a')).map(a => a.innerText.trim()).filter(Boolean);
      if(cats.length === 0) cats = [catEl.innerText.trim()];
    }
  }
  data.categories = cats.join(', ');

  // 5) Author
  data.author = document.querySelector('meta[name="author"]')?.content ||
                document.querySelector('.author, .post-author, .byline')?.innerText?.trim() || '';

  // 6) Meta title / keywords / meta description
  data.meta_title = document.querySelector('meta[property="og:title"]')?.content || document.title || '';
  data.meta_keywords = document.querySelector('meta[name="keywords"]')?.content || '';
  data.meta_description = document.querySelector('meta[name="description"]')?.content || data.description || '';

  // 7) Slug: from canonical or from URL path
  const canon = document.querySelector('link[rel="canonical"]')?.href;
  if(canon) data.slug = new URL(canon).pathname.split('/').filter(Boolean).pop() || '';
  else {
    try {
      const p = new URL(location.href).pathname.split('/').filter(Boolean);
      data.slug = p.pop() || '';
    } catch(e){
      data.slug = '';
    }
  }

  return data;
}

// Fill a single selector with value (handles select/inputs/textarea and checkboxes)
function fillSelector(selector, value){
  if(!selector) return false;
  const el = document.querySelector(selector);
  if(!el) return false;

  const tag = el.tagName.toLowerCase();
  if(tag === 'input' || tag === 'textarea' || tag === 'select'){
    // file inputs cannot be assigned a remote URL programmatically for security.
    if(el.type === 'file'){
      console.warn('File input detected — automated file upload not supported. Provide file manually or implement server-side upload.');
      return false;
    }
    el.focus();
    el.value = value;
    // trigger events
    el.dispatchEvent(new Event('input', {bubbles:true}));
    el.dispatchEvent(new Event('change', {bubbles:true}));
    return true;
  }

  // fallback: set innerText for contenteditable
  if(el.isContentEditable){
    el.innerText = value;
    el.dispatchEvent(new Event('input', {bubbles:true}));
    return true;
  }

  // if element contains multiple inputs (e.g., tag list container) try to fill child input
  const childInput = el.querySelector('input, textarea, select');
  if(childInput){
    childInput.value = value;
    childInput.dispatchEvent(new Event('input', {bubbles:true}));
    childInput.dispatchEvent(new Event('change', {bubbles:true}));
    return true;
  }

  return false;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if(message.action === 'scrape'){
    const d = scrapePage();
    sendResponse({data: d});
    return true;
  }

  if(message.action === 'autofill'){
    // message.data contains the blog fields
    const data = message.data || {};
    let filledCount = 0;
    for(const key in formMapping){
      const selector = formMapping[key];
      if(!selector) continue;
      const value = (data[key] ?? '').toString();
      if(value && fillSelector(selector, value)){
        filledCount++;
      } else {
        // attempt to find input by name as fallback
        const fallback = document.querySelector(`[name="${key}"]`);
        if(fallback){
          fallback.value = value;
          fallback.dispatchEvent(new Event('input', {bubbles:true}));
          fallback.dispatchEvent(new Event('change', {bubbles:true}));
          filledCount++;
        }
      }
    }

    // For category fields that might be checkboxes, tags or selects, you might implement custom logic here.
    sendResponse({status: `Attempted autofill. Fields filled: ${filledCount}`});
    return true;
  }
});
