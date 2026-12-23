import React from 'react';
import ReactDOM from 'react-dom/client';
import PropTypes from 'prop-types';
import * as Recharts from 'recharts';
import * as THREE from 'three';
import html2pdf from 'html2pdf.js';

// Expose bundled libraries AND their top-level globals (React hooks, Recharts
// components) to window so shared non-module frontend/src/*.jsx files work
// identically under Vite ES modules without rewriting them.
Object.assign(window, {
  React,
  ReactDOM,
  PropTypes,
  Recharts,
  THREE,
  html2pdf,
  // React hooks & helpers used as bare globals in frontend/src/*.jsx
  useState: React.useState,
  useEffect: React.useEffect,
  useCallback: React.useCallback,
  useMemo: React.useMemo,
  useRef: React.useRef,
  useReducer: React.useReducer,
  useLayoutEffect: React.useLayoutEffect,
  createContext: React.createContext,
  useContext: React.useContext,
  Fragment: React.Fragment,
  memo: React.memo,
  forwardRef: React.forwardRef,
  Component: React.Component,
  // Recharts components used as bare globals in creator.jsx / IsmViews.jsx
  ...Recharts,
});

window.__APP_CONFIG__ = window.__APP_CONFIG__ || {};
