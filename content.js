// Content script to handle scroll position operations
chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
  if (request.action === 'getScrollPosition') {
    // Get current scroll position
    const scrollY = window.pageYOffset || document.documentElement.scrollTop;
    sendResponse({scrollY: scrollY});
  }
  
  else if (request.action === 'scrollToPosition') {
    // Scroll to saved position
    try {
      window.scrollTo({
        top: request.scrollY,
        behavior: 'smooth'
      });
      
      // Verify scroll position after animation
      setTimeout(() => {
        const currentScrollY = window.pageYOffset || document.documentElement.scrollTop;
        const success = Math.abs(currentScrollY - request.scrollY) < 10; // Allow 10px tolerance
        sendResponse({success: success});
      }, 500);
      
      return true; // Keep message channel open for async response
    } catch (error) {
      sendResponse({success: false, error: error.message});
    }
  }
});