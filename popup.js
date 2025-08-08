document.addEventListener('DOMContentLoaded', function() {
  const saveBtn = document.getElementById('saveBtn');
  const goToBtn = document.getElementById('goToBtn');
  const status = document.getElementById('status');
  const savedPosition = document.getElementById('savedPosition');

  // Get current tab info
  chrome.tabs.query({active: true, currentWindow: true}, async function(tabs) {
    const currentTab = tabs[0];
    const url = currentTab.url;
    
    // Check if the page is a chrome:// or other restricted URL
    if (url.startsWith('chrome://') || url.startsWith('chrome-extension://') || url.startsWith('edge://') || url.startsWith('about:')) {
      updateStatus('Cannot save position on this page', 'error');
      saveBtn.disabled = true;
      goToBtn.disabled = true;
      return;
    }
    
    // Check if we have a saved position for this URL
    checkSavedPosition(url);
    
    // Ensure content script is injected
    await ensureContentScriptInjected(currentTab.id);
    
    // Save button click handler
    saveBtn.addEventListener('click', function() {
      // Add pulse animation
      saveBtn.classList.add('pulse');
      setTimeout(() => saveBtn.classList.remove('pulse'), 300);
      
      saveScrollPosition(currentTab, url);
    });
    
    // Go to button click handler
    goToBtn.addEventListener('click', function() {
      // Add pulse animation
      goToBtn.classList.add('pulse');
      setTimeout(() => goToBtn.classList.remove('pulse'), 300);
      
      goToSavedPosition(currentTab, url);
    });
  });
  
  async function ensureContentScriptInjected(tabId) {
    try {
      // Try to ping the content script
      const response = await new Promise((resolve, reject) => {
        chrome.tabs.sendMessage(tabId, {action: 'ping'}, (response) => {
          if (chrome.runtime.lastError) {
            reject(chrome.runtime.lastError);
          } else {
            resolve(response);
          }
        });
      });
      
      // If we get here, content script is already loaded
      return true;
    } catch (error) {
      // Content script not loaded, inject it
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tabId },
          files: ['content.js']
        });
        
        // Wait a bit for the script to initialize
        await new Promise(resolve => setTimeout(resolve, 100));
        return true;
      } catch (injectionError) {
        console.error('Failed to inject content script:', injectionError);
        return false;
      }
    }
  }
  
  function saveScrollPosition(currentTab, url) {
    chrome.tabs.sendMessage(currentTab.id, {action: 'getScrollPosition'}, function(response) {
      if (chrome.runtime.lastError) {
        console.error('Error getting scroll position:', chrome.runtime.lastError);
        updateStatus('❌ Could not get scroll position', 'error');
        return;
      }
      
      if (response && response.scrollY !== undefined) {
        const positionData = {
          url: url,
          scrollY: response.scrollY,
          timestamp: new Date().toLocaleString()
        };
        
        // Save to chrome storage
        chrome.storage.local.set({[url]: positionData}, function() {
          updateUI(positionData);
          updateStatus('✅ Position saved!', 'success');
          
          setTimeout(() => {
            updateStatus('📍 Position saved for this page', 'info');
          }, 2000);
        });
      } else {
        updateStatus('❌ Invalid response from page', 'error');
      }
    });
  }
  
  function goToSavedPosition(currentTab, url) {
    chrome.storage.local.get([url], function(result) {
      if (result[url]) {
        chrome.tabs.sendMessage(currentTab.id, {
          action: 'scrollToPosition',
          scrollY: result[url].scrollY
        }, function(response) {
          if (chrome.runtime.lastError) {
            console.error('Error scrolling to position:', chrome.runtime.lastError);
            updateStatus('❌ Could not scroll to position', 'error');
            return;
          }
          
          if (response && response.success) {
            updateStatus('🎯 Scrolled to saved position!', 'success');
            
            setTimeout(() => {
              updateStatus('📍 Position saved for this page', 'info');
            }, 2000);
          } else {
            // updateStatus('❌ Could not scroll to position', 'error');
          }
        });
      }
    });
  }
  
  function checkSavedPosition(url) {
    chrome.storage.local.get([url], function(result) {
      if (result[url]) {
        updateUI(result[url]);
      }
    });
  }
  
  function updateUI(positionData) {
    goToBtn.disabled = false;
    updateStatus('📍 Position saved for this page', 'info');
    
    savedPosition.style.display = 'block';
    savedPosition.innerHTML = `
      <strong>📍 Saved Position:</strong><br>
      <div style="margin: 8px 0;">
        <span style="font-weight: 600;">Y Position:</span> ${positionData.scrollY}px
      </div>
      <small>🕒 ${positionData.timestamp}</small>
    `;
    
    // Add fade-in animation
    savedPosition.style.opacity = '0';
    savedPosition.style.transform = 'translateY(10px)';
    setTimeout(() => {
      savedPosition.style.transition = 'all 0.3s ease';
      savedPosition.style.opacity = '1';
      savedPosition.style.transform = 'translateY(0)';
    }, 50);
  }
  
  function updateStatus(message, type = '') {
    status.textContent = message;
    
    // Remove existing status classes
    status.classList.remove('success', 'error', 'info');
    
    // Add new status class if provided
    if (type) {
      status.classList.add(type);
    }
    
    // Add pulse animation for feedback
    status.classList.add('pulse');
    setTimeout(() => status.classList.remove('pulse'), 300);
  }
});