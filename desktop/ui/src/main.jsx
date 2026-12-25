import './styles.css';
import './bootstrap.js';
import './transport.js';

// Load shared Think Decision UI modules in exact dependency order
import '@shared-ui/context/AppContext.jsx';
import '@shared-ui/i18n/common.jsx';
import '@shared-ui/i18n/auth.jsx';
import '@shared-ui/i18n/creator.jsx';
import '@shared-ui/i18n/expert.jsx';
import '@shared-ui/i18n/tutorials.jsx';
import '@shared-ui/i18n/index.jsx';
import '@shared-ui/i18n/ui-text.jsx';
import '@shared-ui/utils.jsx';
import '@shared-ui/components.jsx';
import '@shared-ui/components/ErrorBoundary.jsx';
import '@shared-ui/components/FormField.jsx';
import '@shared-ui/components/TrueFocus.jsx';
import '@shared-ui/components/IsmViews.jsx';
import '@shared-ui/components/FacilitatorTools.jsx';
import '@shared-ui/hooks.jsx';
import '@shared-ui/hooks/useFormValidation.js';
import '@shared-ui/auth.jsx';
import '@shared-ui/tutorials.jsx';
import '@shared-ui/tutorialSidebar.jsx';
import '@shared-ui/tutorialPage.jsx';
import '@shared-ui/creator.jsx';
import '@shared-ui/expert.jsx';
import '@shared-ui/app.jsx';

import React from 'react';
import ReactDOM from 'react-dom/client';
import DesktopControls from './DesktopControls.jsx';

const hubEl = document.getElementById('desktop-hub-root');
if (hubEl) {
  ReactDOM.createRoot(hubEl).render(React.createElement(DesktopControls));
}
