/*! Afficionado AutoLink | https://github.com/angelcosta/afficionado | MIT License */
(function () {
  'use strict';

  var currentScript = typeof document !== 'undefined' ? document.currentScript : null;

  function readScriptAttr(name) {
    if (!currentScript) return null;
    return currentScript.getAttribute(name);
  }

  function parseBool(val, fallback) {
    if (val === null || val === undefined || val === '') return fallback;
    var s = String(val).trim().toLowerCase();
    if (s === 'false' || s === '0' || s === 'no' || s === 'off') return false;
    if (s === 'true' || s === '1' || s === 'yes' || s === 'on') return true;
    return fallback;
  }

  function parseOptionalValue(val) {
    var s = String(val || '').trim();
    if (!s || s.toLowerCase() === 'none') return '';
    return s;
  }

  function parseMaxLinks(val, fallback) {
    if (val === null || val === undefined || val === '') return fallback;
    var s = String(val).trim().toLowerCase();
    if (!s || s === 'none' || s === 'unlimited' || s === 'false') return 0;
    var n = parseInt(s, 10);
    if (isNaN(n) || n < 0) return fallback;
    return n;
  }

  var AUTO_INCLUDE_SELECTOR =
    'article, main, [role="main"], .entry-content, .post-content, .article-content, .article-body, .blog-post, .prose, .ipsComment_content';

  var DEFAULTS = {
    src: '/links.txt',
    target: '_blank',
    rel: 'sponsored noopener noreferrer',
    title: '',
    once: true,
    oncePerUrl: true,
    maxLinks: 0,
    maxPerKeyword: 0,
    caseSensitive: false,
    rootSelector: '',
    excludeSelector: '',
    skipUrls: '',
    utm: '',
    track: '',
    linkClass: 'autolink',
    observe: true,
    debug: false,
  };

  // Explicit <script data-*> overrides (null means "not specified on script tag")
  var SCRIPT_OVERRIDES = {
    src: readScriptAttr('data-src'),
    target: readScriptAttr('data-target'),
    rel: readScriptAttr('data-rel'),
    title: readScriptAttr('data-title'),
    once: readScriptAttr('data-once'),
    oncePerUrl: readScriptAttr('data-once-per-url'),
    maxLinks: readScriptAttr('data-max-links'),
    maxPerKeyword: readScriptAttr('data-max-per-keyword'),
    caseSensitive: readScriptAttr('data-case-sensitive'),
    rootSelector: readScriptAttr('data-include') !== null
      ? readScriptAttr('data-include')
      : readScriptAttr('data-root'),
    excludeSelector: readScriptAttr('data-exclude'),
    skipUrls: readScriptAttr('data-skip-url'),
    utm: readScriptAttr('data-utm'),
    track: readScriptAttr('data-track'),
    linkClass: readScriptAttr('data-class'),
    observe: readScriptAttr('data-observe'),
    debug: readScriptAttr('data-debug'),
  };

  var EXCLUDED_TAGS = {
    A: 1,
    ASIDE: 1,
    BUTTON: 1,
    CANVAS: 1,
    CODE: 1,
    EMBED: 1,
    FOOTER: 1,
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
    OPTGROUP: 1,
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

  function parseLinksFileWithSettings(text, baseHref) {
    var lines = String(text || '').split(/\r?\n/);
    var seen = Object.create(null);
    var entries = [];
    var settings = {};

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line || line.charAt(0) === '#') continue;

      // Optional @directive settings (e.g. @include p, li | @exclude span, .sidebar)
      if (line.charAt(0) === '@') {
        var dirMatch = line.match(/^@([a-z-]+)(?:\s*[:=]\s*|\s+)(.*)$/i);
        if (dirMatch) {
          var dirName = dirMatch[1].toLowerCase();
          var dirVal = dirMatch[2].trim();
          if (dirName === 'include' || dirName === 'root') {
            settings.rootSelector = parseOptionalValue(dirVal);
          } else if (dirName === 'exclude') {
            settings.excludeSelector = parseOptionalValue(dirVal);
          } else if (dirName === 'class') {
            settings.linkClass = parseOptionalValue(dirVal);
          } else if (dirName === 'target') {
            settings.target = parseOptionalValue(dirVal);
          } else if (dirName === 'rel') {
            settings.rel = parseOptionalValue(dirVal);
          } else if (dirName === 'title') {
            settings.title = parseOptionalValue(dirVal);
          } else if (dirName === 'once') {
            settings.once = parseBool(dirVal, DEFAULTS.once);
          } else if (dirName === 'once-per-url') {
            settings.oncePerUrl = parseBool(dirVal, DEFAULTS.oncePerUrl);
          } else if (dirName === 'max-links') {
            settings.maxLinks = parseMaxLinks(dirVal, DEFAULTS.maxLinks);
          } else if (dirName === 'max-per-keyword') {
            settings.maxPerKeyword = parseMaxLinks(dirVal, DEFAULTS.maxPerKeyword);
          } else if (dirName === 'case-sensitive') {
            settings.caseSensitive = parseBool(dirVal, DEFAULTS.caseSensitive);
          } else if (dirName === 'skip-url') {
            settings.skipUrls = parseOptionalValue(dirVal);
          } else if (dirName === 'utm') {
            settings.utm = parseOptionalValue(dirVal);
          } else if (dirName === 'track') {
            settings.track = parseOptionalValue(dirVal);
          } else if (dirName === 'observe') {
            settings.observe = parseBool(dirVal, DEFAULTS.observe);
          } else if (dirName === 'debug') {
            settings.debug = parseBool(dirVal, DEFAULTS.debug);
          }
        }
        continue;
      }

      // Support one or multiple keywords before the URL:
      //   keyword1, https://example.com
      //   keyword1, keyword2, https://example.com
      //   keyword1 | keyword2, https://example.com
      //   =ExactCase, https://example.com  (per-keyword case-sensitive)
      var match = line.match(/^(.+)\s*,\s*((?:https?:\/\/|\/)\S*)$/i);
      if (!match) continue;

      var rawKeywords = match[1];
      var rawUrl = match[2].trim();
      if (!rawKeywords || !rawUrl) continue;

      var safeUrl = normalizeUrl(rawUrl, baseHref);
      if (!safeUrl) continue;

      var canonical = canonicalPageUrl(safeUrl);
      var keywordList = rawKeywords.split(/[,|]/);

      for (var k = 0; k < keywordList.length; k++) {
        var keyword = keywordList[k].replace(/\s+/g, ' ').trim();
        if (!keyword) continue;

        var caseSensitive = false;
        if (keyword.charAt(0) === '=' && keyword.length > 1) {
          caseSensitive = true;
          keyword = keyword.slice(1).replace(/\s+/g, ' ').trim();
          if (!keyword) continue;
        }

        var key = normalizeKeyword(keyword);
        var exactKey = keyword;
        var seenKey = caseSensitive ? 'cs:' + exactKey : 'ci:' + key;
        if (seen[seenKey]) continue;
        seen[seenKey] = true;

        entries.push({
          keyword: keyword,
          key: key,
          exactKey: exactKey,
          caseSensitive: caseSensitive,
          url: safeUrl,
          canonicalUrl: canonical,
        });
      }
    }

    // Match longer phrases before shorter substrings (e.g. "cloud hosting" before "cloud")
    entries.sort(function (a, b) {
      return b.keyword.length - a.keyword.length;
    });

    return {
      entries: entries,
      settings: settings,
    };
  }

  function parseLinksFile(text, baseHref) {
    return parseLinksFileWithSettings(text, baseHref).entries;
  }

  function resolveConfig(fileSettings, scriptOverrides) {
    var fs = fileSettings || {};
    var so = scriptOverrides || {};

    var once = so.once !== null && so.once !== undefined
      ? parseBool(so.once, DEFAULTS.once)
      : (fs.once !== undefined ? fs.once : DEFAULTS.once);

    var oncePerUrl;
    if (so.oncePerUrl !== null && so.oncePerUrl !== undefined) {
      oncePerUrl = parseBool(so.oncePerUrl, once);
    } else if (fs.oncePerUrl !== undefined) {
      oncePerUrl = fs.oncePerUrl;
    } else {
      // Follow `once` by default so `@once false` allows multiple links per URL unless overridden
      oncePerUrl = once;
    }

    return {
      src: so.src !== null && so.src !== undefined ? so.src : DEFAULTS.src,
      target: so.target !== null && so.target !== undefined
        ? parseOptionalValue(so.target)
        : (fs.target !== undefined ? fs.target : DEFAULTS.target),
      rel: so.rel !== null && so.rel !== undefined
        ? parseOptionalValue(so.rel)
        : (fs.rel !== undefined ? fs.rel : DEFAULTS.rel),
      title: so.title !== null && so.title !== undefined
        ? parseOptionalValue(so.title)
        : (fs.title !== undefined ? fs.title : DEFAULTS.title),
      once: once,
      oncePerUrl: oncePerUrl,
      maxLinks: so.maxLinks !== null && so.maxLinks !== undefined
        ? parseMaxLinks(so.maxLinks, DEFAULTS.maxLinks)
        : (fs.maxLinks !== undefined ? fs.maxLinks : DEFAULTS.maxLinks),
      maxPerKeyword: so.maxPerKeyword !== null && so.maxPerKeyword !== undefined
        ? parseMaxLinks(so.maxPerKeyword, DEFAULTS.maxPerKeyword)
        : (fs.maxPerKeyword !== undefined ? fs.maxPerKeyword : DEFAULTS.maxPerKeyword),
      caseSensitive: so.caseSensitive !== null && so.caseSensitive !== undefined
        ? parseBool(so.caseSensitive, DEFAULTS.caseSensitive)
        : (fs.caseSensitive !== undefined ? fs.caseSensitive : DEFAULTS.caseSensitive),
      rootSelector: so.rootSelector !== null && so.rootSelector !== undefined
        ? parseOptionalValue(so.rootSelector)
        : (fs.rootSelector !== undefined ? fs.rootSelector : DEFAULTS.rootSelector),
      excludeSelector: so.excludeSelector !== null && so.excludeSelector !== undefined
        ? parseOptionalValue(so.excludeSelector)
        : (fs.excludeSelector !== undefined ? fs.excludeSelector : DEFAULTS.excludeSelector),
      skipUrls: so.skipUrls !== null && so.skipUrls !== undefined
        ? parseOptionalValue(so.skipUrls)
        : (fs.skipUrls !== undefined ? fs.skipUrls : DEFAULTS.skipUrls),
      utm: so.utm !== null && so.utm !== undefined
        ? parseOptionalValue(so.utm)
        : (fs.utm !== undefined ? fs.utm : DEFAULTS.utm),
      track: so.track !== null && so.track !== undefined
        ? parseOptionalValue(so.track)
        : (fs.track !== undefined ? fs.track : DEFAULTS.track),
      linkClass: so.linkClass !== null && so.linkClass !== undefined
        ? parseOptionalValue(so.linkClass)
        : (fs.linkClass !== undefined ? fs.linkClass : DEFAULTS.linkClass),
      observe: so.observe !== null && so.observe !== undefined
        ? parseBool(so.observe, DEFAULTS.observe)
        : (fs.observe !== undefined ? fs.observe : DEFAULTS.observe),
      debug: so.debug !== null && so.debug !== undefined
        ? parseBool(so.debug, DEFAULTS.debug)
        : (fs.debug !== undefined ? fs.debug : DEFAULTS.debug),
    };
  }

  function buildMatcher(entries, globalCaseSensitive) {
    if (!entries.length) return null;
    var parts = [];
    var map = Object.create(null);
    var exactMap = Object.create(null);
    var ciMap = Object.create(null);

    for (var i = 0; i < entries.length; i++) {
      var entry = entries[i];
      parts.push(escapeRegex(entry.keyword).replace(/ /g, '\\s+'));
      var exact = entry.exactKey || entry.keyword;
      if (globalCaseSensitive || entry.caseSensitive) {
        if (!exactMap[exact]) exactMap[exact] = entry;
      } else {
        if (!ciMap[entry.key]) ciMap[entry.key] = entry;
      }
      if (!map[entry.key]) map[entry.key] = entry;
    }

    return {
      regex: new RegExp(parts.join('|'), globalCaseSensitive ? 'g' : 'gi'),
      map: map,
      exactMap: exactMap,
      ciMap: ciMap,
      caseSensitive: Boolean(globalCaseSensitive),
    };
  }

  function isWordBoundary(text, start, end) {
    var prev = start > 0 ? text.charAt(start - 1) : '';
    var next = end < text.length ? text.charAt(end) : '';
    if (prev && WORD_CHAR.test(prev)) return false;
    if (next && WORD_CHAR.test(next)) return false;
    return true;
  }

  function matchesSelector(el, selector) {
    if (!selector || !el || typeof el.matches !== 'function') return false;
    try {
      return el.matches(selector);
    } catch (_) {
      return false;
    }
  }

  function isExcludedElement(el, excludeSelector) {
    if (!el || el.nodeType !== 1) return false;
    if (EXCLUDED_TAGS[el.tagName]) return true;
    if (el.isContentEditable || el.getAttribute('contenteditable') === 'true') return true;
    if (el.hasAttribute('data-no-autolink') || el.hasAttribute('data-autolink')) return true;
    if (el.classList && el.classList.contains('no-autolink')) return true;
    var role = el.getAttribute('role');
    if (role && EXCLUDED_ROLES[role.toLowerCase()]) return true;
    if (excludeSelector && matchesSelector(el, excludeSelector)) return true;
    return false;
  }

  function parseCommentMarker(node) {
    if (!node || node.nodeType !== 8) return 0;
    var val = String(node.nodeValue || '').trim().toLowerCase();
    if (val === 'no-autolink' || val === 'autolink:off' || val === 'afficionado:off') return 1;
    if (val === '/no-autolink' || val === 'end no-autolink' || val === 'autolink:on' || val === 'afficionado:on') return -1;
    return 0;
  }

  function isInsideCommentSkip(node) {
    var cur = node;
    while (cur && cur.parentNode) {
      var prev = cur.previousSibling;
      while (prev) {
        var marker = parseCommentMarker(prev);
        if (marker === -1) break;
        if (marker === 1) return true;
        prev = prev.previousSibling;
      }
      cur = cur.parentNode;
    }
    return false;
  }

  function hasExcludedAncestor(node, excludeSelector) {
    var parent = node.nodeType === 1 ? node : node.parentElement;
    while (parent) {
      if (isExcludedElement(parent, excludeSelector)) return true;
      parent = parent.parentElement;
    }
    return isInsideCommentSkip(node);
  }

  function collectTextNodes(node, out, seenNodes, excludeSelector, ctx) {
    if (!node) return;
    if (node.nodeType === 8) {
      if (ctx) {
        var marker = parseCommentMarker(node);
        if (marker === 1) ctx.skip += 1;
        else if (marker === -1 && ctx.skip > 0) ctx.skip -= 1;
      }
      return;
    }
    if (node.nodeType === 1) {
      if (isExcludedElement(node, excludeSelector)) return;
      for (var child = node.firstChild; child; child = child.nextSibling) {
        collectTextNodes(child, out, seenNodes, excludeSelector, ctx);
      }
    } else if (node.nodeType === 3) {
      if (ctx && ctx.skip > 0) return;
      if (node.nodeValue && node.nodeValue.trim()) {
        if (seenNodes) {
          if (seenNodes.has(node)) return;
          seenNodes.add(node);
        }
        out.push(node);
      }
    }
  }

  function appendUtmParams(url, utm) {
    if (!utm) return url;
    var cleaned = String(utm).trim().replace(/^[?&]+/, '');
    if (!cleaned) return url;
    try {
      var parsed = new URL(url);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return url;
      var params = new URLSearchParams(cleaned);
      params.forEach(function (val, key) {
        if (key && !parsed.searchParams.has(key)) {
          parsed.searchParams.set(key, val);
        }
      });
      return parsed.href;
    } catch (_) {
      return url;
    }
  }

  function shouldSkipUrl(pageUrl, skipPatternList) {
    if (!skipPatternList || !pageUrl) return false;
    var pathname = '';
    var pathWithSearch = '';
    try {
      var u = new URL(pageUrl);
      pathname = (u.pathname || '/').toLowerCase();
      pathWithSearch = pathname + (u.search || '').toLowerCase();
    } catch (_) {
      pathname = String(pageUrl).toLowerCase();
      pathWithSearch = pathname;
    }
    var normPath = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
    var patterns = String(skipPatternList).split(',');

    for (var i = 0; i < patterns.length; i++) {
      var p = patterns[i].trim().toLowerCase();
      if (!p) continue;
      if (p.charAt(0) !== '/' && p.charAt(0) !== '?') {
        p = '/' + p;
      }
      if (p.indexOf('?') !== -1) {
        if (p.charAt(p.length - 1) === '*') {
          if (pathWithSearch.indexOf(p.slice(0, -1)) === 0) return true;
        } else if (pathWithSearch.indexOf(p) !== -1) {
          return true;
        }
        continue;
      }
      if (p.charAt(p.length - 1) === '*') {
        var prefix = p.slice(0, -1);
        if (pathname.indexOf(prefix) === 0) return true;
        continue;
      }
      var normP = p.length > 1 ? p.replace(/\/+$/, '') : p;
      if (normP === '/') {
        if (normPath === '/') return true;
      } else if (normPath === normP || normPath.indexOf(normP + '/') === 0) {
        return true;
      }
    }
    return false;
  }

  function createLinkElement(doc, matchedText, url, keyword, config) {
    var a = doc.createElement('a');
    a.href = config.utm ? appendUtmParams(url, config.utm) : url;
    a.textContent = matchedText;
    a.setAttribute('data-autolink', 'true');
    if (keyword) {
      a.setAttribute('data-autolink-keyword', keyword);
    }
    if (config.target) {
      a.target = config.target;
    }
    if (config.rel) {
      a.rel = config.rel;
    }
    if (config.title) {
      a.title = config.title;
    }
    if (config.linkClass) {
      a.className = config.linkClass;
    }
    return a;
  }

  function processTextNode(textNode, matcher, state, currentCanonicalUrl, config) {
    var text = textNode.nodeValue;
    if (!text) return 0;

    var maxLinks = config.maxLinks > 0 ? config.maxLinks : 0;
    if (typeof state.count !== 'number') {
      state.count = 0;
    }
    if (maxLinks && state.count >= maxLinks) return 0;

    var keyLimit = config.maxPerKeyword > 0 ? config.maxPerKeyword : (config.once ? 1 : 0);
    var urlLimit = config.oncePerUrl ? (config.maxPerKeyword > 0 ? config.maxPerKeyword : 1) : 0;

    var linkedKeys = state.keys || state;
    var linkedUrls = state.urls || Object.create(null);

    var regex = matcher.regex;
    regex.lastIndex = 0;

    var replacements = [];
    var match;

    while ((match = regex.exec(text)) !== null) {
      if (maxLinks && state.count >= maxLinks) break;

      var matchedText = match[0];
      var start = match.index;
      var end = start + matchedText.length;

      if (!isWordBoundary(text, start, end)) {
        regex.lastIndex = start + 1;
        continue;
      }

      var exact = matchedText.replace(/\s+/g, ' ').trim();
      var key = normalizeKeyword(matchedText);
      var entry = (matcher.exactMap && matcher.exactMap[exact]) ||
        (matcher.ciMap ? matcher.ciMap[key] : matcher.map[key]);
      if (!entry) continue;

      if (entry.canonicalUrl === currentCanonicalUrl) {
        continue;
      }

      var stateKey = (entry.caseSensitive || config.caseSensitive) ? exact : key;
      var keyCount = typeof linkedKeys[stateKey] === 'number' ? linkedKeys[stateKey] : (linkedKeys[stateKey] ? 1 : 0);
      if (keyLimit && keyCount >= keyLimit) {
        continue;
      }

      var urlCount = typeof linkedUrls[entry.canonicalUrl] === 'number'
        ? linkedUrls[entry.canonicalUrl]
        : (linkedUrls[entry.canonicalUrl] ? 1 : 0);
      if (urlLimit && urlCount >= urlLimit) {
        continue;
      }

      linkedKeys[stateKey] = keyCount + 1;
      linkedUrls[entry.canonicalUrl] = urlCount + 1;
      state.count += 1;

      replacements.push({
        start: start,
        end: end,
        text: matchedText,
        url: entry.url,
        keyword: entry.keyword,
      });
    }

    if (!replacements.length || !textNode.parentNode) return 0;

    var doc = textNode.ownerDocument;
    var frag = doc.createDocumentFragment();
    var cursor = 0;

    for (var i = 0; i < replacements.length; i++) {
      var item = replacements[i];
      if (item.start > cursor) {
        frag.appendChild(doc.createTextNode(text.slice(cursor, item.start)));
      }
      frag.appendChild(createLinkElement(doc, item.text, item.url, item.keyword, config));
      cursor = item.end;
    }

    if (cursor < text.length) {
      frag.appendChild(doc.createTextNode(text.slice(cursor)));
    }

    textNode.parentNode.replaceChild(frag, textNode);
    return replacements.length;
  }

  function getRoots(doc, selector) {
    if (selector) {
      var isAuto = String(selector).trim().toLowerCase() === 'auto';
      var query = isAuto ? AUTO_INCLUDE_SELECTOR : selector;
      try {
        var found = doc.querySelectorAll(query);
        if (found.length) return Array.prototype.slice.call(found);
        return isAuto && doc.body ? [doc.body] : [];
      } catch (_) {
        return isAuto && doc.body ? [doc.body] : [];
      }
    }
    return doc.body ? [doc.body] : [];
  }

  function runOnNodes(nodes, matcher, state, currentCanonicalUrl, config) {
    var maxLinks = config.maxLinks > 0 ? config.maxLinks : 0;
    if (typeof state.count !== 'number') {
      state.count = 0;
    }
    if (maxLinks && state.count >= maxLinks) return 0;

    var textNodes = [];
    var seenNodes = typeof Set !== 'undefined' ? new Set() : null;
    var excludeSelector = config.excludeSelector || '';
    var created = 0;

    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (!node || !node.isConnected) continue;
      if (hasExcludedAncestor(node, excludeSelector)) continue;
      collectTextNodes(node, textNodes, seenNodes, excludeSelector, { skip: 0 });
    }

    for (var j = 0; j < textNodes.length; j++) {
      if (maxLinks && state.count >= maxLinks) break;
      created += processTextNode(textNodes[j], matcher, state, currentCanonicalUrl, config);
    }

    return created;
  }

  function parseTrackProviders(trackSetting) {
    var raw = String(trackSetting || '').trim().toLowerCase();
    if (!raw || raw === 'none' || raw === 'false' || raw === 'off' || raw === '0') {
      return null;
    }
    var tokens = raw.split(/[\s,|]+/);
    var out = { ga4: false, plausible: false, custom: false };
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      if (t === 'all' || t === 'true' || t === '1') {
        out.ga4 = true;
        out.plausible = true;
        out.custom = true;
      } else if (t === 'ga4' || t === 'gtag' || t === 'ga') {
        out.ga4 = true;
      } else if (t === 'plausible') {
        out.plausible = true;
      } else if (t === 'custom' || t === 'event') {
        out.custom = true;
      }
    }
    return (out.ga4 || out.plausible || out.custom) ? out : null;
  }

  function dispatchTrackEvent(linkEl, providers, debugMode) {
    if (!linkEl || !providers || typeof window === 'undefined') return;
    var payload = {
      keyword: linkEl.getAttribute('data-autolink-keyword') || linkEl.textContent || '',
      url: linkEl.href || linkEl.getAttribute('href') || '',
      text: linkEl.textContent || '',
    };

    if (providers.ga4 && typeof window.gtag === 'function') {
      try {
        window.gtag('event', 'affiliate_click', {
          keyword: payload.keyword,
          link_url: payload.url,
          link_text: payload.text,
        });
      } catch (_) {}
    }

    if (providers.plausible && typeof window.plausible === 'function') {
      try {
        window.plausible('affiliate_click', {
          props: {
            keyword: payload.keyword,
            url: payload.url,
          },
        });
      } catch (_) {}
    }

    if (providers.custom && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      try {
        window.dispatchEvent(new CustomEvent('autolink:click', { detail: payload }));
      } catch (_) {}
    }

    if (debugMode && typeof console !== 'undefined' && console.info) {
      console.info('[autolink] Tracked affiliate_click', payload);
    }
  }

  function findAutoLinkAncestor(target) {
    var el = target;
    while (el && el.nodeType !== 1) {
      el = el.parentElement || el.parentNode;
    }
    while (el && el.nodeType === 1) {
      if (el.tagName === 'A' && el.getAttribute('data-autolink') === 'true') {
        return el;
      }
      el = el.parentElement;
    }
    return null;
  }

  function attachClickTracking(doc, trackSetting, debugMode) {
    var providers = parseTrackProviders(trackSetting);
    if (!providers || !doc || typeof doc.addEventListener !== 'function') return;

    doc.addEventListener('click', function (e) {
      var link = findAutoLinkAncestor(e && e.target);
      if (link) dispatchTrackEvent(link, providers, debugMode);
    });

    doc.addEventListener('auxclick', function (e) {
      if (!e || e.button !== 1) return;
      var link = findAutoLinkAncestor(e.target);
      if (link) dispatchTrackEvent(link, providers, debugMode);
    });
  }

  function isDebugQuery() {
    try {
      if (typeof window === 'undefined' || !window.location) return false;
      var params = new URLSearchParams(window.location.search);
      var val = params.get('autolink_debug');
      return val === '1' || val === 'true';
    } catch (_) {
      return false;
    }
  }

  function enableDebugHighlight(doc) {
    if (!doc || !doc.head || doc.querySelector('style[data-autolink-debug]')) return;
    var style = doc.createElement('style');
    style.setAttribute('data-autolink-debug', 'true');
    style.textContent =
      'a[data-autolink="true"]{outline:2px solid #f59e0b !important;background:#fef3c7 !important;color:#92400e !important;border-radius:3px !important;padding:0 2px !important;}';
    doc.head.appendChild(style);
  }

  function init() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    if (window.__afficionadoAutoLinkInit) {
      if ((isDebugQuery() || parseBool(SCRIPT_OVERRIDES.debug, false)) && typeof console !== 'undefined' && console.info) {
        console.info('[autolink] Already initialized; skipping duplicate script tag.');
      }
      return;
    }

    var src = SCRIPT_OVERRIDES.src !== null ? SCRIPT_OVERRIDES.src : DEFAULTS.src;
    var fetchUrl = normalizeUrl(src, window.location.href);
    if (!fetchUrl) return;

    window.__afficionadoAutoLinkInit = true;

    fetch(fetchUrl)
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.text();
      })
      .then(function (text) {
        var parsed = parseLinksFileWithSettings(text, window.location.href);
        var config = resolveConfig(parsed.settings, SCRIPT_OVERRIDES);
        var debugMode = config.debug || isDebugQuery();
        var matcher = buildMatcher(parsed.entries, config.caseSensitive);

        if (!matcher) {
          if (debugMode && typeof console !== 'undefined' && console.info) {
            console.info('[autolink] Debug: 0 valid keyword rules found in ' + fetchUrl);
          }
          return;
        }

        var state = { keys: Object.create(null), urls: Object.create(null), count: 0 };
        var lastHref = window.location.href;
        var currentCanonical = canonicalPageUrl(lastHref);
        var isMutating = false;
        var totalCreated = 0;

        if (debugMode) {
          enableDebugHighlight(document);
        }

        if (config.track) {
          attachClickTracking(document, config.track, debugMode);
        }

        function applyToRoots(targetNodes) {
          if (window.location.href !== lastHref) {
            lastHref = window.location.href;
            currentCanonical = canonicalPageUrl(lastHref);
            state = { keys: Object.create(null), urls: Object.create(null), count: 0 };
            totalCreated = 0;
          }

          if (shouldSkipUrl(lastHref, config.skipUrls)) {
            return;
          }

          isMutating = true;
          try {
            var nodes = targetNodes || getRoots(document, config.rootSelector);
            totalCreated += runOnNodes(nodes, matcher, state, currentCanonical, config);
          } finally {
            isMutating = false;
          }
        }

        function start() {
          var skipped = shouldSkipUrl(window.location.href, config.skipUrls);
          if (!skipped) {
            applyToRoots();
          }

          if (debugMode && typeof console !== 'undefined' && console.info) {
            console.info('[autolink] Debug summary', {
              src: fetchUrl,
              skippedByUrlRule: skipped,
              rulesLoaded: parsed.entries.length,
              linksCreated: totalCreated,
              linkedKeywords: Object.keys(state.keys),
              config: config,
            });
          }

          if (config.observe && typeof MutationObserver !== 'undefined' && document.body) {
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

                if (config.rootSelector) {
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
          console.warn('[autolink] Could not load ' + src + ':', err.message || err);
        }
      });
  }

  function applyToContainer(container, linksText, overrides, pageHref) {
    var baseHref = pageHref || (typeof window !== 'undefined' ? window.location.href : 'https://example.com/');
    var parsed = parseLinksFileWithSettings(linksText, baseHref);
    var config = resolveConfig(parsed.settings, overrides || {});
    var matcher = buildMatcher(parsed.entries, config.caseSensitive);
    var state = { keys: Object.create(null), urls: Object.create(null), count: 0 };
    var skipped = shouldSkipUrl(baseHref, config.skipUrls);
    var created = 0;

    if (!skipped && matcher && container) {
      var nodes = [container];
      if (config.rootSelector && typeof container.querySelectorAll === 'function') {
        var isAuto = String(config.rootSelector).trim().toLowerCase() === 'auto';
        var query = isAuto ? AUTO_INCLUDE_SELECTOR : config.rootSelector;
        try {
          var found = container.querySelectorAll(query);
          nodes = found.length ? Array.prototype.slice.call(found) : (isAuto ? [container] : []);
        } catch (_) {
          nodes = isAuto ? [container] : [];
        }
      }
      created = runOnNodes(nodes, matcher, state, canonicalPageUrl(baseHref), config);
    }

    return {
      entries: parsed.entries,
      settings: parsed.settings,
      config: config,
      skipped: skipped,
      linksCreated: created,
      linkedKeys: Object.keys(state.keys),
      linkedUrls: Object.keys(state.urls),
    };
  }

  var api = {
    AUTO_INCLUDE_SELECTOR: AUTO_INCLUDE_SELECTOR,
    parseLinksFile: parseLinksFile,
    parseLinksFileWithSettings: parseLinksFileWithSettings,
    resolveConfig: resolveConfig,
    buildMatcher: buildMatcher,
    isWordBoundary: isWordBoundary,
    shouldSkipUrl: shouldSkipUrl,
    appendUtmParams: appendUtmParams,
    parseTrackProviders: parseTrackProviders,
    dispatchTrackEvent: dispatchTrackEvent,
    processTextNode: processTextNode,
    runOnNodes: runOnNodes,
    getRoots: getRoots,
    canonicalPageUrl: canonicalPageUrl,
    applyToContainer: applyToContainer,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    if (typeof window !== 'undefined') {
      window.AfficionadoAutoLink = api;
    }
    if (parseBool(readScriptAttr('data-auto'), true)) {
      init();
    }
  }
})();
