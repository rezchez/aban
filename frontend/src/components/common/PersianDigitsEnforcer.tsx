"use client";

import { useEffect } from "react";
import { hasLatinOrArabicDigits, toPersianDigits } from "@/lib/persian-digits";

const EXCLUDED_TAGS = new Set([
  "INPUT",
  "TEXTAREA",
  "SELECT",
  "OPTION",
  "SCRIPT",
  "STYLE",
  "NOSCRIPT",
]);

function shouldSkipElement(el: Element | null): boolean {
  let current: Element | null = el;
  while (current) {
    if (EXCLUDED_TAGS.has(current.tagName)) return true;
    if (current.getAttribute("data-latin-digits") === "true") return true;
    if ((current as HTMLElement).isContentEditable) return true;
    current = current.parentElement;
  }
  return false;
}

function convertTextNode(node: Text) {
  const value = node.nodeValue;
  if (!value || !hasLatinOrArabicDigits(value)) return;
  if (shouldSkipElement(node.parentElement)) return;
  const converted = toPersianDigits(value);
  if (converted !== value) {
    node.nodeValue = converted;
  }
}

function convertSubtree(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) {
    convertTextNode(root as Text);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  if (shouldSkipElement(root as Element)) return;

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let current = walker.nextNode();
  while (current) {
    convertTextNode(current as Text);
    current = walker.nextNode();
  }
}

/**
 * Globally converts displayed ASCII (0-9) and Arabic-Indic digits to Persian digits (۰-۹)
 * across all rendered text nodes while leaving inputs, selects, scripts, and API state intact.
 */
export function PersianDigitsEnforcer() {
  useEffect(() => {
    if (!document.body) return;

    convertSubtree(document.body);

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "characterData") {
          convertTextNode(mutation.target as Text);
        } else if (mutation.type === "childList") {
          mutation.addedNodes.forEach((node) => {
            convertSubtree(node);
          });
        }
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => observer.disconnect();
  }, []);

  return null;
}
