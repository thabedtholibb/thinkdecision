import React from 'react';
import ReactDOM from 'react-dom/client';
import PropTypes from 'prop-types';
import * as Recharts from 'recharts';
import * as THREE from 'three';
import html2pdf from 'html2pdf.js';

// Expose bundled libraries to window for zero-rewrite reuse of frontend/src/*.jsx
window.React = React;
window.ReactDOM = ReactDOM;
window.PropTypes = PropTypes;
window.Recharts = Recharts;
window.THREE = THREE;
window.html2pdf = html2pdf;
window.__APP_CONFIG__ = window.__APP_CONFIG__ || {};
