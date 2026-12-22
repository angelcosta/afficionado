(function () {
  'use strict';

  var currentScript = typeof document !== 'undefined' ? document.currentScript : null;

  function getAttr(name, fallback) {
    if (!currentScript) return fallback;
    var val = currentScript.getAttribute(name);
    return val !== null ? val : fallback;
  }

  var CONFIG = {
    src: getAttr('data-src', '/links.txt'),
    target: getAttr('data-target', '_blank'),
    rel: getAttr('data-rel', 'sponsored noopener noreferrer'),
    once: getAttr('data-once', 'true').toLowerCase() !== 'false',
    rootSelector: getAttr('data-root', ''),
    linkClass: getAttr('data-class', 'autolink'),
    observe: getAttr('data-observe', 'true').toLowerCase() !== 'false',
  };

  var EXCLUDED_TAGS = {
    A: 1,
    ASIDE: 1,
    BUTTON: 1,
    CANVAS: 1,
    CODE: 1,
    EMBED: 1,
    FOOTER: 1,
    FORM: 1,
    H1: 1,
    H2: 1,
    H3: 1,
    H4: 1,
    H5: 1,
    H6: 1,
    HEADER: 1,
    IFRAME: 1,
    INPUT: 1,
    KBD: 1,
    LABEL: 1,
    MATH: 1,
    NAV: 1,
    NOSCRIPT: 1,
    OBJECT: 1,
    OPTION: 1,
    PRE: 1,
    SAMP: 1,
    SCRIPT: 1,
    SELECT: 1,
    STYLE: 1,
    SVG: 1,
    TEMPLATE: 1,
    TEXTAREA: 1,
    TITLE: 1,
  };

  var EXCLUDED_ROLES = {
    banner: 1,
    contentinfo: 1,
    menu: 1,
    menubar: 1,
    navigation: 1,
  };

  var WORD_CHAR;
  try {
    WORD_CHAR = new RegExp('[\\p{L}\\p{N}_]', 'u');
  } catch (_) {
    WORD_CHAR = /[a-zA-Z0-9_]/;
  }

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function normalizeKeyword(str) {
    return str.replace(/\s+/g, ' ').trim().toLowerCase();
  }

  function normalizeUrl(raw, baseHref) {
    try {
      var parsed = new URL(raw, baseHref);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return null;
      }
      return parsed.href;
    } catch (_) {
      return null;
    }
  }

  function canonicalPageUrl(url) {
    try {
      var u = new URL(url);
      var path = u.pathname.replace(/\/+$/, '') || '/';
      return u.origin + path + u.search;
    } catch (_) {
      return url;
    }
  }

  function parseLinksFile(text, baseHref) {
    var lines = String(text || '').split(/\r?\n/);
    var seen = Object.create(null);
    var entries = [];

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line || line.charAt(0) === '#') continue;

      var match = line.match(/^(.+?)\s*,\s*((?:https?:\/\/|\/)\S.*)$/i);
      if (!match) continue;

      var keyword = match[1].replace(/\s+/g, ' ').trim();
      var rawUrl = match[2].trim();
      if (!keyword || !rawUrl) continue;

      var safeUrl = normalizeUrl(rawUrl, baseHref);
      if (!safeUrl) continue;

      var key = normalizeKeyword(keyword);
      if (seen[key]) continue;
      seen[key] = true;

      entries.push({
        keyword: keyword,
        key: key,
        url: safeUrl,
        canonicalUrl: canonicalPageUrl(safeUrl),
      });
    }

    // Match longer phrases before shorter substrings (e.g. "cloud hosting" before "cloud")
    entries.sort(function (a, b) {
      return b.keyword.length - a.keyword.length;
    });

    return entries;
  }

  function buildMatcher(entries) {
    if (!entries.length) return null;
    var parts = [];
    var map = Object.create(null);

    for (var i = 0; i < entries.length; i++) {
      var entry = entries[i];
      parts.push(escapeRegex(entry.keyword).replace(/ /g, '\\s+'));
      map[entry.key] = entry;
    }

    return {
      regex: new RegExp(parts.join('|'), 'gi'),
      map: map,
    };
  }

  function isWordBoundary(text, start, end) {
    var prev = start > 0 ? text.charAt(start - 1) : '';
    var next = end < text.length ? text.charAt(end) : '';
    if (prev && WORD_CHAR.test(prev)) return false;
    if (next && WORD_CHAR.test(next)) return false;
    return true;
  }

  function isExcludedElement(el) {
    if (!el || el.nodeType !== 1) return false;
    if (EXCLUDED_TAGS[el.tagName]) return true;
    if (el.isContentEditable || el.getAttribute('contenteditable') === 'true') return true;
    if (el.hasAttribute('data-no-autolink') || el.hasAttribute('data-autolink')) return true;
    if (el.classList && el.classList.contains('no-autolink')) return true;
    var role = el.getAttribute('role');
    if (role && EXCLUDED_ROLES[role.toLowerCase()]) return true;
    return false;
  }

  function hasExcludedAncestor(node) {
    var parent = node.nodeType === 1 ? node : node.parentElement;
    while (parent) {
      if (isExcludedElement(parent)) return true;
      parent = parent.parentElement;
    }
    return false;
  }

  function collectTextNodes(node, out) {
    if (!node) return;
    if (node.nodeType === 1) {
      if (isExcludedElement(node)) return;
      for (var child = node.firstChild; child; child = child.nextSibling) {
        collectTextNodes(child, out);
      }
    } else if (node.nodeType === 3) {
      if (node.nodeValue && node.nodeValue.trim()) {
        out.push(node);
      }
    }
  }

  function createLinkElement(doc, matchedText, url, config) {
    var a = doc.createElement('a');
    a.href = url;
    a.textContent = matchedText;
    a.setAttribute('data-autolink', 'true');
    if (config.target) {
      a.target = config.target;
    }
    if (config.rel) {
      a.rel = config.rel;
    }
    if (config.linkClass) {
      a.className = config.linkClass;
    }
    return a;
  }

  function processTextNode(textNode, matcher, linkedKeys, currentCanonicalUrl, config) {
    var text = textNode.nodeValue;
    if (!text) return false;

    var regex = matcher.regex;
    regex.lastIndex = 0;

    var replacements = [];
    var match;

    while ((match = regex.exec(text)) !== null) {
      var matchedText = match[0];
      var start = match.index;
      var end = start + matchedText.length;

      if (!isWordBoundary(text, start, end)) {
        regex.lastIndex = start + 1;
        continue;
      }

      var key = normalizeKeyword(matchedText);
      var entry = matcher.map[key];
      if (!entry) continue;

      if (entry.canonicalUrl === currentCanonicalUrl) {
        continue;
      }

      if (config.once && linkedKeys[key]) {
        continue;
      }

      if (config.once) {
        linkedKeys[key] = true;
      }

      replacements.push({
        start: start,
        end: end,
        text: matchedText,
        url: entry.url,
      });
    }

    if (!replacements.length || !textNode.parentNode) return false;

    var doc = textNode.ownerDocument;
    var frag = doc.createDocumentFragment();
    var cursor = 0;

    for (var i = 0; i < replacements.length; i++) {
      var item = replacements[i];
      if (item.start > cursor) {
        frag.appendChild(doc.createTextNode(text.slice(cursor, item.start)));
      }
      frag.appendChild(createLinkElement(doc, item.text, item.url, config));
      cursor = item.end;
    }

    if (cursor < text.length) {
      frag.appendChild(doc.createTextNode(text.slice(cursor)));
    }

    textNode.parentNode.replaceChild(frag, textNode);
    return true;
  }

  function getRoots(doc, selector) {
    if (selector) {
      var found = doc.querySelectorAll(selector);
      return found.length ? Array.prototype.slice.call(found) : [];
    }
    return doc.body ? [doc.body] : [];
  }

  function runOnNodes(nodes, matcher, linkedKeys, currentCanonicalUrl, config) {
    var textNodes = [];
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (!node || !node.isConnected) continue;
      if (hasExcludedAncestor(node)) continue;
      collectTextNodes(node, textNodes);
    }

    for (var j = 0; j < textNodes.length; j++) {
      processTextNode(textNodes[j], matcher, linkedKeys, currentCanonicalUrl, config);
    }
  }

  function init() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    var fetchUrl = normalizeUrl(CONFIG.src, window.location.href);
    if (!fetchUrl) return;

    fetch(fetchUrl)
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.text();
      })
      .then(function (text) {
        var entries = parseLinksFile(text, window.location.href);
        var matcher = buildMatcher(entries);
        if (!matcher) return;

        var linkedKeys = Object.create(null);
        var lastHref = window.location.href;
        var currentCanonical = canonicalPageUrl(lastHref);
        var isMutating = false;

        function applyToRoots(targetNodes) {
          if (window.location.href !== lastHref) {
            lastHref = window.location.href;
            currentCanonical = canonicalPageUrl(lastHref);
            linkedKeys = Object.create(null);
          }

          isMutating = true;
          try {
            var nodes = targetNodes || getRoots(document, CONFIG.rootSelector);
            runOnNodes(nodes, matcher, linkedKeys, currentCanonical, CONFIG);
          } finally {
            isMutating = false;
          }
        }

        function start() {
          applyToRoots();

          if (CONFIG.observe && typeof MutationObserver !== 'undefined' && document.body) {
            var pending = [];
            var timer = null;

            var observer = new MutationObserver(function (mutations) {
              if (isMutating) return;

              for (var i = 0; i < mutations.length; i++) {
                var added = mutations[i].addedNodes;
                for (var j = 0; j < added.length; j++) {
                  var n = added[j];
                  if (n.nodeType === 1 || n.nodeType === 3) {
                    pending.push(n);
                  }
                }
              }

              if (!pending.length) return;
              if (timer) clearTimeout(timer);
              timer = setTimeout(function () {
                var batch = pending;
                pending = [];
                timer = null;

                if (CONFIG.rootSelector) {
                  applyToRoots();
                } else {
                  applyToRoots(batch);
                }
              }, 100);
            });

            observer.observe(document.body, {
              childList: true,
              subtree: true,
            });
          }
        }

        if (document.readyState === 'loading') {
          document.addEventListener('DOMContentLoaded', start, { once: true });
        } else {
          start();
        }
      })
      .catch(function (err) {
        if (typeof console !== 'undefined' && console.warn) {
          console.warn('[autolink] Could not load ' + CONFIG.src + ':', err.message || err);
        }
      });
  }

  // Expose pure helpers for Node/test environments without polluting browser globals
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      parseLinksFile: parseLinksFile,
      buildMatcher: buildMatcher,
      isWordBoundary: isWordBoundary,
      processTextNode: processTextNode,
      runOnNodes: runOnNodes,
      canonicalPageUrl: canonicalPageUrl,
    };
  } else {
    init();
  }
})();
