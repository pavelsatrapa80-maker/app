/**
 * Google Analytics 4 Tracking Functions
 */

// Helper function to send events to GA4
export const ga4Event = (eventName, parameters = {}) => {
  if (typeof window !== 'undefined' && window.gtag) {
    window.gtag('event', eventName, parameters);
  }
};

/**
 * Track page view
 */
export const ga4PageView = (url) => {
  ga4Event('page_view', {
    page_path: url,
    page_title: document.title,
  });
};

/**
 * Track event view (when user clicks on event card)
 */
export const ga4EventView = (eventSlug, eventTitle, category) => {
  ga4Event('view_item', {
    item_id: eventSlug,
    item_name: eventTitle,
    item_category: category,
  });
};

/**
 * Track search
 */
export const ga4Search = (searchTerm) => {
  ga4Event('search', {
    search_term: searchTerm,
  });
};

/**
 * Track filter use
 */
export const ga4FilterUse = (filterType, filterValue) => {
  ga4Event('filter_interaction', {
    filter_type: filterType, // 'city' or 'category'
    filter_value: filterValue,
  });
};

/**
 * Track feedback submission
 */
export const ga4FeedbackSubmit = (feedbackType, hasEmail) => {
  ga4Event('feedback_submit', {
    feedback_type: feedbackType, // 'event_issue' or 'general_feedback'
    has_email: hasEmail ? 'yes' : 'no',
  });
};

/**
 * Track issue report
 */
export const ga4ReportIssue = (issueType, eventSlug) => {
  ga4Event('report_issue', {
    issue_type: issueType, // 'wrong_date', 'wrong_location', 'cancelled', 'other'
    event_slug: eventSlug,
  });
};

/**
 * Track outbound link click (e.g., ticket URL)
 */
export const ga4OutboundLink = (url, eventTitle) => {
  ga4Event('click', {
    link_url: url,
    link_text: eventTitle,
    outbound: true,
  });
};
