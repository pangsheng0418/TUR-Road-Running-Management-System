/**
 * ============================================================================
 * 跑管家｜即時賽道地圖與軌跡佈置引擎 (js/tur-map.js)
 * ----------------------------------------------------------------------------
 * 核心能力：
 *  1. GPX / KML / GeoJSON 純前端解析 + Douglas-Peucker 簡化 + Google Polyline 壓縮
 *  2. 雙引擎地圖轉接器：Google Maps JS API（主力）＋ Leaflet / OSM 台灣圖資（零費用備援）
 *     - 按需動態載入（未點開地圖頁不下載任何外部 SDK，對既有頁面零負擔）
 *     - Google API Key 失效／額度滿時自動無縫降級回免費圖資，永不開天窗
 *  3. 晶片感應插值推估引擎（同時支援距離賽 distance 與繞圈賽 lap_timed，內建站前 80m 防超前鎖定）
 *  4. 後台「賽道軌跡與站點佈置器」（專區 1）＋ 前台「公開即時動態地圖」（免登入）＋ 戰情室版
 * ============================================================================
 */
(function (global) {
  'use strict';

  const C = global.TurCore;

  /* ==========================================================================
   * 1. 幾何、軌跡簡化與 Encoded Polyline 編解碼引擎
   * ========================================================================== */
  const Geo = (() => {
    const R_KM = 6371.0088;

    function toRad(deg) { return (deg * Math.PI) / 180; }

    function haversineKm(lat1, lng1, lat2, lng2) {
      const dLat = toRad(lat2 - lat1);
      const dLng = toRad(lng2 - lng1);
      const a = Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
      return 2 * R_KM * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
    }

    function encodeSignedNumber(num) {
      let sgn = num << 1;
      if (num < 0) sgn = ~sgn;
      let out = '';
      while (sgn >= 0x20) {
        out += String.fromCharCode((0x20 | (sgn & 0x1f)) + 63);
        sgn >>= 5;
      }
      out += String.fromCharCode(sgn + 63);
      return out;
    }

    function encodePolyline(points) {
      let lastLat = 0;
      let lastLng = 0;
      let result = '';
      for (let i = 0; i < points.length; i++) {
        const lat = Math.round(Number(points[i].lat) * 1e5);
        const lng = Math.round(Number(points[i].lng) * 1e5);
        result += encodeSignedNumber(lat - lastLat) + encodeSignedNumber(lng - lastLng);
        lastLat = lat;
        lastLng = lng;
      }
      return result;
    }

    function decodePolyline(str) {
      if (!str || typeof str !== 'string') return [];
      const points = [];
      let index = 0;
      let lat = 0;
      let lng = 0;
      while (index < str.length) {
        let b;
        let shift = 0;
        let result = 0;
        do {
          b = str.charCodeAt(index++) - 63;
          result |= (b & 0x1f) << shift;
          shift += 5;
        } while (b >= 0x20 && index < str.length);
        const dlat = (result & 1) ? ~(result >> 1) : (result >> 1);
        lat += dlat;

        shift = 0;
        result = 0;
        do {
          b = str.charCodeAt(index++) - 63;
          result |= (b & 0x1f) << shift;
          shift += 5;
        } while (b >= 0x20 && index < str.length);
        const dlng = (result & 1) ? ~(result >> 1) : (result >> 1);
        lng += dlng;

        points.push({ lat: lat / 1e5, lng: lng / 1e5 });
      }
      return points;
    }

    function perpDistSq(p, a, b) {
      let x = a.lng;
      let y = a.lat;
      let dx = b.lng - x;
      let dy = b.lat - y;
      if (dx !== 0 || dy !== 0) {
        const t = ((p.lng - x) * dx + (p.lat - y) * dy) / (dx * dx + dy * dy);
        if (t > 1) { x = b.lng; y = b.lat; }
        else if (t > 0) { x += dx * t; y += dy * t; }
      }
      dx = p.lng - x;
      dy = p.lat - y;
      return dx * dx + dy * dy;
    }

    function douglasPeucker(pts, eps) {
      if (pts.length <= 2) return pts.slice();
      const sqEps = eps * eps;
      const keep = new Uint8Array(pts.length);
      keep[0] = 1;
      keep[pts.length - 1] = 1;
      const stack = [[0, pts.length - 1]];
      while (stack.length) {
        const [first, last] = stack.pop();
        let maxSq = 0;
        let idx = -1;
        for (let i = first + 1; i < last; i++) {
          const d = perpDistSq(pts[i], pts[first], pts[last]);
          if (d > maxSq) { maxSq = d; idx = i; }
        }
        if (maxSq > sqEps && idx > first) {
          keep[idx] = 1;
          stack.push([first, idx], [idx, last]);
        }
      }
      const out = [];
      for (let i = 0; i < pts.length; i++) if (keep[i]) out.push(pts[i]);
      return out;
    }

    // 自動簡化軌跡至 Google Sheets 單格安全容量內（預設最多 900 點）
    function simplifyPoints(rawPts, maxPoints = 900) {
      const clean = [];
      for (let i = 0; i < rawPts.length; i++) {
        const lat = Number(rawPts[i].lat);
        const lng = Number(rawPts[i].lng);
        if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;
        if (clean.length) {
          const prev = clean[clean.length - 1];
          if (Math.abs(prev.lat - lat) < 1e-6 && Math.abs(prev.lng - lng) < 1e-6) continue;
        }
        clean.push({ lat, lng });
      }
      if (clean.length <= maxPoints) return clean;
      let eps = 0.00004; // 約 4 公尺起跳
      let out = clean;
      for (let attempt = 0; attempt < 12 && out.length > maxPoints; attempt++) {
        out = douglasPeucker(clean, eps);
        eps *= 1.65;
      }
      if (out.length > maxPoints) {
        const step = (out.length - 1) / (maxPoints - 1);
        const sampled = [];
        for (let i = 0; i < maxPoints; i++) sampled.push(out[Math.round(i * step)]);
        out = sampled;
      }
      return out;
    }

    function hydratePoints(pts) {
      if (!Array.isArray(pts) || !pts.length) {
        return { points: [], totalKm: 0, bounds: null };
      }
      let cum = 0;
      let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180;
      const out = pts.map((p, i) => {
        const lat = Number(p.lat);
        const lng = Number(p.lng);
        if (i > 0) cum += haversineKm(pts[i - 1].lat, pts[i - 1].lng, lat, lng);
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
        if (lng < minLng) minLng = lng;
        if (lng > maxLng) maxLng = lng;
        return { lat, lng, cumKm: Number(cum.toFixed(4)) };
      });
      return {
        points: out,
        totalKm: Number(cum.toFixed(3)),
        bounds: { minLat, maxLat, minLng, maxLng, centerLat: (minLat + maxLat) / 2, centerLng: (minLng + maxLng) / 2 }
      };
    }

    function pointAtKm(hydratedPts, targetKm) {
      if (C && typeof C.getPointByKm === 'function') {
        return C.getPointByKm(hydratedPts, targetKm);
      }
      if (!hydratedPts || !hydratedPts.length) return null;
      if (hydratedPts.length === 1 || targetKm <= 0) {
        return { lat: hydratedPts[0].lat, lng: hydratedPts[0].lng, km: 0 };
      }
      const last = hydratedPts[hydratedPts.length - 1];
      if (targetKm >= last.cumKm) {
        return { lat: last.lat, lng: last.lng, km: Number(last.cumKm.toFixed(3)) };
      }
      let lo = 0;
      let hi = hydratedPts.length - 1;
      while (lo < hi - 1) {
        const mid = (lo + hi) >> 1;
        if (hydratedPts[mid].cumKm <= targetKm) lo = mid;
        else hi = mid;
      }
      const a = hydratedPts[lo];
      const b = hydratedPts[hi];
      const span = Math.max(1e-6, b.cumKm - a.cumKm);
      const t = Math.max(0, Math.min(1, (targetKm - a.cumKm) / span));
      return {
        lat: Number((a.lat + (b.lat - a.lat) * t).toFixed(6)),
        lng: Number((a.lng + (b.lng - a.lng) * t).toFixed(6)),
        km: Number(targetKm.toFixed(3))
      };
    }

    function snapToRoute(hydratedPts, lat, lng) {
      if (!hydratedPts || !hydratedPts.length) {
        return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)), routeKm: 0, distMeters: 0 };
      }
      if (hydratedPts.length === 1) {
        return {
          lat: hydratedPts[0].lat,
          lng: hydratedPts[0].lng,
          routeKm: 0,
          distMeters: Math.round(haversineKm(lat, lng, hydratedPts[0].lat, hydratedPts[0].lng) * 1000)
        };
      }
      const cosLat = Math.cos(toRad(lat));
      let bestDistKm = Infinity;
      let best = { lat: hydratedPts[0].lat, lng: hydratedPts[0].lng, routeKm: 0 };
      for (let i = 1; i < hydratedPts.length; i++) {
        const a = hydratedPts[i - 1];
        const b = hydratedPts[i];
        const ax = a.lng * cosLat, ay = a.lat;
        const bx = b.lng * cosLat, by = b.lat;
        const px = lng * cosLat, py = lat;
        const dx = bx - ax, dy = by - ay;
        const len2 = dx * dx + dy * dy;
        const t = len2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
        const slat = a.lat + (b.lat - a.lat) * t;
        const slng = a.lng + (b.lng - a.lng) * t;
        const dKm = haversineKm(lat, lng, slat, slng);
        if (dKm < bestDistKm) {
          bestDistKm = dKm;
          best = {
            lat: Number(slat.toFixed(6)),
            lng: Number(slng.toFixed(6)),
            routeKm: Number((a.cumKm + (b.cumKm - a.cumKm) * t).toFixed(2))
          };
        }
      }
      return { ...best, distMeters: Math.round(bestDistKm * 1000) };
    }

    function parseGpxOrKml(rawText, fileName = '') {
      const text = String(rawText || '').trim();
      if (!text) throw new Error('檔案內容為空');
      const lower = String(fileName || '').toLowerCase();

      // GeoJSON
      if (lower.endsWith('.json') || lower.endsWith('.geojson') || text.startsWith('{')) {
        const obj = JSON.parse(text);
        const pts = [];
        const collectCoords = (coords) => {
          if (!Array.isArray(coords)) return;
          if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
            pts.push({ lng: coords[0], lat: coords[1] });
          } else {
            coords.forEach(collectCoords);
          }
        };
        const walk = (g) => {
          if (!g) return;
          if (g.type === 'FeatureCollection') (g.features || []).forEach(walk);
          else if (g.type === 'Feature') walk(g.geometry);
          else if (g.type === 'LineString' || g.type === 'MultiLineString') collectCoords(g.coordinates);
          else if (g.type === 'GeometryCollection') (g.geometries || []).forEach(walk);
        };
        walk(obj);
        if (pts.length < 2) throw new Error('GeoJSON 中找不到有效的路線折線 (LineString)');
        return { points: pts, waypoints: [], format: 'GeoJSON' };
      }

      if (String(text || '').length > 15 * 1024 * 1024) {
        throw new Error('軌跡檔過大（超過 15MB），請簡化點數後再上傳');
      }
      if (/<!DOCTYPE\b|<!ENTITY\b/i.test(text)) {
        throw new Error('不支援含 DOCTYPE / ENTITY 宣告之 XML 檔案');
      }
      const parser = new DOMParser();
      const xml = parser.parseFromString(text, 'application/xml');
      if (xml.getElementsByTagName('parsererror').length) {
        throw new Error('XML 格式解析失敗，請確認檔案為有效的 GPX 或 KML');
      }
      const parseCoord = (rawLat, rawLng) => {
        if (rawLat === null || rawLat === undefined || rawLng === null || rawLng === undefined) return null;
        const sLat = String(rawLat).trim();
        const sLng = String(rawLng).trim();
        if (!sLat || !sLng) return null;
        const lat = Number(sLat);
        const lng = Number(sLng);
        if (!isFinite(lat) || !isFinite(lng)) return null;
        if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
        return { lat, lng };
      };

      // GPX
      const trkpts = Array.from(xml.getElementsByTagName('trkpt'));
      const rtepts = trkpts.length ? [] : Array.from(xml.getElementsByTagName('rtept'));
      const gpxNodes = trkpts.length ? trkpts : rtepts;
      if (gpxNodes.length) {
        const pts = gpxNodes
          .map((n) => parseCoord(n.getAttribute('lat'), n.getAttribute('lon')))
          .filter(Boolean);
        if (pts.length >= 2) {
          const waypoints = Array.from(xml.getElementsByTagName('wpt')).map((w) => {
            const c = parseCoord(w.getAttribute('lat'), w.getAttribute('lon'));
            if (!c) return null;
            return { name: (w.getElementsByTagName('name')[0]?.textContent || '').trim(), lat: c.lat, lng: c.lng };
          }).filter(Boolean);
          return { points: pts, waypoints, format: 'GPX' };
        }
      }

      // KML（合併多段 LineString 路線，避免只取最長單段導致多段賽道遭截斷）
      const coordNodes = Array.from(xml.getElementsByTagName('coordinates'));
      if (coordNodes.length) {
        const mergedLinePts = [];
        const waypoints = [];
        coordNodes.forEach((cn) => {
          const tokens = String(cn.textContent || '').trim().split(/\s+/).filter(Boolean);
          const arr = tokens.map((tok) => {
            const parts = tok.split(',');
            return parseCoord(parts[1], parts[0]);
          }).filter(Boolean);
          if (arr.length === 1) {
            const pm = cn.closest?.('Placemark');
            const nm = (pm?.getElementsByTagName('name')[0]?.textContent || '').trim();
            waypoints.push({ name: nm, lat: arr[0].lat, lng: arr[0].lng });
          } else if (arr.length >= 2) {
            mergedLinePts.push(...arr);
          }
        });
        if (mergedLinePts.length >= 2) {
          return { points: mergedLinePts, waypoints, format: 'KML' };
        }
      }

      throw new Error('找不到路線軌跡點（請確認 GPX 含 trkpt/rtept，或 KML 含 LineString coordinates）');
    }

    // 內建 2 條台灣真實座標示範賽道（供承辦人無檔案時一鍵測試）
    function getDemoRoutePoints(kind = 'distance') {
      if (kind === 'lap') {
        // 台北大佳河濱公園環狀繞圈示範路線（約 3.4 km 封閉圈）
        return [
          { lat: 25.0726, lng: 121.5335 }, { lat: 25.0744, lng: 121.5378 },
          { lat: 25.0762, lng: 121.5426 }, { lat: 25.0774, lng: 121.5482 },
          { lat: 25.0768, lng: 121.5528 }, { lat: 25.0749, lng: 121.5524 },
          { lat: 25.0736, lng: 121.5472 }, { lat: 25.0725, lng: 121.5415 },
          { lat: 25.0717, lng: 121.5364 }, { lat: 25.0726, lng: 121.5335 }
        ];
      }
      // 台北大佳河濱 → 圓山 → 百齡 → 關渡 → 社子島折返 → 美堤 → 大佳（真實河濱路線）
      return [
        { lat: 25.0726, lng: 121.5335 }, { lat: 25.0734, lng: 121.5270 },
        { lat: 25.0755, lng: 121.5218 }, { lat: 25.0802, lng: 121.5194 },
        { lat: 25.0865, lng: 121.5162 }, { lat: 25.0932, lng: 121.5105 },
        { lat: 25.1008, lng: 121.5032 }, { lat: 25.1085, lng: 121.4945 },
        { lat: 25.1156, lng: 121.4820 }, { lat: 25.1210, lng: 121.4695 },
        { lat: 25.1248, lng: 121.4615 }, { lat: 25.1172, lng: 121.4648 },
        { lat: 25.1086, lng: 121.4730 }, { lat: 25.1004, lng: 121.4842 },
        { lat: 25.0938, lng: 121.4975 }, { lat: 25.0890, lng: 121.5110 },
        { lat: 25.0842, lng: 121.5245 }, { lat: 25.0808, lng: 121.5380 },
        { lat: 25.0792, lng: 121.5522 }, { lat: 25.0772, lng: 121.5638 },
        { lat: 25.0748, lng: 121.5540 }, { lat: 25.0734, lng: 121.5428 },
        { lat: 25.0726, lng: 121.5335 }
      ];
    }

    const CATEGORY_ROUTE_COLORS = ['#0284c7', '#10b981', '#f59e0b', '#a855f7', '#f43f5e', '#06b6d4', '#84cc16'];

    function getCategoryRouteColor(catId, evCats = [], customColor = '') {
      const cc = String(customColor || '').trim();
      if (/^#[0-9a-fA-F]{3,8}$/.test(cc)) return cc;
      const idx = (evCats || []).findIndex((c) => c.catId === catId);
      return CATEGORY_ROUTE_COLORS[(idx >= 0 ? idx : 0) % CATEGORY_ROUTE_COLORS.length];
    }

    function parseEventRouteConfig(ev) {
      const cfg = C.parseJsonSafe(ev?.routeConfigJson, null);
      if (!cfg || typeof cfg !== 'object') return null;
      let pts = [];
      if (Array.isArray(cfg.points) && cfg.points.length) {
        pts = C.normalizeTrackPoints ? C.normalizeTrackPoints(cfg.points) : cfg.points;
      } else if (cfg.polyline) {
        pts = decodePolyline(cfg.polyline);
      }

      const rawCatRoutes = (cfg.categoryRoutes && typeof cfg.categoryRoutes === 'object') ? cfg.categoryRoutes : {};
      const categoryRoutes = {};
      Object.entries(rawCatRoutes).forEach(([cid, cr]) => {
        if (!cid || !cr || typeof cr !== 'object') return;
        let cPts = [];
        if (Array.isArray(cr.points) && cr.points.length) {
          cPts = C.normalizeTrackPoints ? C.normalizeTrackPoints(cr.points) : cr.points;
        } else if (cr.polyline) {
          cPts = decodePolyline(cr.polyline);
        }
        if (cPts.length < 2) return;
        const ch = hydratePoints(cPts);
        categoryRoutes[cid] = {
          ...cr,
          catId: cid,
          points: ch.points,
          routeTotalKm: Number(cr.routeTotalKm || ch.totalKm || 0),
          bounds: ch.bounds,
          center: ch.bounds ? [Number(ch.bounds.centerLat.toFixed(5)), Number(ch.bounds.centerLng.toFixed(5))] : (cr.center || [25.0726, 121.5335])
        };
      });

      const hasMasterRoute = pts.length >= 2;
      const firstCatRoute = Object.values(categoryRoutes)[0] || null;
      if (!hasMasterRoute && !firstCatRoute) return null;

      const hydrated = hasMasterRoute ? hydratePoints(pts) : { points: [], totalKm: 0, bounds: firstCatRoute?.bounds || null };
      const auxMarkers = Array.isArray(cfg.auxMarkers)
        ? cfg.auxMarkers
            .filter((m) => m && typeof m === 'object')
            .map((m, idx) => ({
              id: String(m.id || `AUX-${idx + 1}`),
              km: Number(m.km || 0),
              name: String(m.name || '輔助標示點').trim()
            }))
        : [];
      return {
        ...cfg,
        auxMarkers,
        hasMasterRoute,
        categoryRoutes,
        points: hydrated.points,
        routeTotalKm: Number(cfg.routeTotalKm || hydrated.totalKm || 0),
        bounds: hydrated.bounds,
        center: cfg.center || (hydrated.bounds ? [Number(hydrated.bounds.centerLat.toFixed(5)), Number(hydrated.bounds.centerLng.toFixed(5))] : (firstCatRoute?.center || [25.0726, 121.5335]))
      };
    }

    function buildCategoryRouteEntry(rawPts, meta = {}, { minPoints = 400, maxPoints = 650 } = {}) {
      const comp = C.compressTrackPoints
        ? C.compressTrackPoints(rawPts, { minPoints, maxPoints })
        : { rawCount: rawPts.length, compressedCount: rawPts.length, totalKm: 0, points: rawPts, points2d: rawPts.map((p) => [Number(p.lat.toFixed(5)), Number(p.lng.toFixed(5)), 0]) };
      if (comp.points2d.length < 2) throw new Error('組別有效軌跡點不足 2 點');
      const hydrated = hydratePoints(comp.points);
      return {
        name: String(meta.name || '分組專屬軌跡').trim(),
        source: String(meta.source || 'gpx').trim(),
        color: String(meta.color || '#10b981').trim(),
        pointCount: comp.points2d.length,
        rawPointCount: Number(meta.rawPointCount || comp.rawCount || rawPts.length),
        routeTotalKm: comp.totalKm || hydrated.totalKm,
        center: hydrated.bounds ? [Number(hydrated.bounds.centerLat.toFixed(5)), Number(hydrated.bounds.centerLng.toFixed(5))] : [25.0726, 121.5335],
        updatedAt: C.formatDateTime(),
        points: comp.points2d
      };
    }

    function buildEventRouteConfig(rawPts, meta = {}) {
      const MAX_JSON_CHARS = 25000;
      const hasRawMaster = Array.isArray(rawPts) && rawPts.length >= 2;
      const catRoutesIn = (meta.categoryRoutes && typeof meta.categoryRoutes === 'object') ? meta.categoryRoutes : {};
      const cleanCatEntries = Object.entries(catRoutesIn).filter(([cid, cr]) => cid && cr && typeof cr === 'object' && ((Array.isArray(cr.points) && cr.points.length >= 2) || cr.polyline));
      if (!hasRawMaster && !cleanCatEntries.length) {
        throw new Error('有效軌跡點不足 2 點');
      }

      const auxMarkers = Array.isArray(meta.auxMarkers)
        ? meta.auxMarkers
            .filter((m) => m && String(m.name || '').trim())
            .map((m, idx) => ({
              id: String(m.id || `AUX-${Date.now()}-${idx}`),
              km: Number(Number(m.km || 0).toFixed(2)),
              name: String(m.name || '').trim().slice(0, 40)
            }))
        : [];

      const buildWithLimit = (masterMax, catMax) => {
        const comp = hasRawMaster
          ? C.compressTrackPoints(rawPts, { minPoints: Math.min(400, masterMax), maxPoints: masterMax })
          : { rawCount: 0, compressedCount: 0, totalKm: 0, points: [], points2d: [] };
        const hydrated = comp.points.length >= 2 ? hydratePoints(comp.points) : { points: [], totalKm: 0, bounds: null };
        const cleanCatRoutes = {};
        cleanCatEntries.forEach(([cid, cr]) => {
          const cRawPts = Array.isArray(cr.points) && cr.points.length >= 2
            ? C.normalizeTrackPoints(cr.points)
            : decodePolyline(cr.polyline);
          cleanCatRoutes[cid] = buildCategoryRouteEntry(cRawPts, cr, { minPoints: Math.min(250, catMax), maxPoints: catMax });
        });
        const firstCatCenter = Object.values(cleanCatRoutes)[0]?.center || [25.0726, 121.5335];
        const out = {
          version: 4,
          name: String(meta.name || '賽道主軌跡').trim(),
          source: String(meta.source || 'gpx').trim(),
          color: String(meta.color || '#0284c7').trim(),
          pointCount: comp.points2d.length,
          rawPointCount: Number(meta.rawPointCount || comp.rawCount || 0),
          routeTotalKm: comp.totalKm || hydrated.totalKm,
          center: hydrated.bounds ? [Number(hydrated.bounds.centerLat.toFixed(5)), Number(hydrated.bounds.centerLng.toFixed(5))] : firstCatCenter,
          updatedAt: C.formatDateTime(),
          auxMarkers,
          points: comp.points2d
        };
        if (Object.keys(cleanCatRoutes).length > 0) {
          out.categoryRoutes = cleanCatRoutes;
        }
        return out;
      };

      // 嚴格檢核 JSON 字元數控制在 25,000 字元以內（遠低於 Google 試算表 50,000 字元上限）
      let masterMax = 800;
      let catMax = cleanCatEntries.length > 1 ? Math.max(180, Math.floor(600 / cleanCatEntries.length)) : 600;
      let out = buildWithLimit(masterMax, catMax);
      for (let tries = 0; tries < 6 && JSON.stringify(out).length > MAX_JSON_CHARS; tries++) {
        masterMax = Math.max(80, Math.floor(masterMax * 0.65));
        catMax = Math.max(60, Math.floor(catMax * 0.65));
        out = buildWithLimit(masterMax, catMax);
      }
      return out;
    }

    return {
      CATEGORY_ROUTE_COLORS, getCategoryRouteColor,
      haversineKm, encodePolyline, decodePolyline, simplifyPoints,
      hydratePoints, pointAtKm, snapToRoute, parseGpxOrKml,
      getDemoRoutePoints, parseEventRouteConfig, buildCategoryRouteEntry, buildEventRouteConfig
    };
  })();

  /* ==========================================================================
   * 2. 地圖 SDK 按需載入器（Leaflet 免費備援 + Google Maps JS API 主力）
   * ========================================================================== */
  const SdkLoader = (() => {
    let leafletPromise = null;
    let googlePromise = null;
    let googleLoadedKey = '';
    let googleAuthFailed = false;

    function loadCss(href) {
      return new Promise((resolve) => {
        if (document.querySelector(`link[href="${href}"]`)) return resolve();
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = href;
        link.onload = () => resolve();
        link.onerror = () => resolve();
        document.head.appendChild(link);
      });
    }

    function loadScript(src, timeoutMs = 10000) {
      return new Promise((resolve, reject) => {
        const existing = document.querySelector(`script[src="${src}"]`);
        if (existing && existing.dataset.loaded === '1') return resolve();
        const s = document.createElement('script');
        s.src = src;
        s.async = true;
        s.defer = true;
        const timer = setTimeout(() => {
          s.remove();
          reject(new Error('載入超時：' + src));
        }, timeoutMs);
        s.onload = () => {
          clearTimeout(timer);
          s.dataset.loaded = '1';
          resolve();
        };
        s.onerror = () => {
          clearTimeout(timer);
          s.remove();
          reject(new Error('無法載入：' + src));
        };
        document.head.appendChild(s);
      });
    }

    async function loadLeaflet() {
      if (global.L && global.L.map) return global.L;
      if (leafletPromise) return leafletPromise;
      leafletPromise = (async () => {
        const cdns = [
          {
            css: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
            js: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
          },
          {
            css: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css',
            js: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'
          }
        ];
        for (const cdn of cdns) {
          try {
            await loadCss(cdn.css);
            await loadScript(cdn.js, 9000);
            if (global.L && global.L.map) return global.L;
          } catch (_) {}
        }
        leafletPromise = null;
        throw new Error('無法載入免費地圖套件 (Leaflet)，請確認網路連線');
      })();
      return leafletPromise;
    }

    async function loadGoogleMaps(apiKey) {
      const key = String(apiKey || '').trim();
      if (!key) throw new Error('未設定 Google Maps API Key');
      if (googleLoadedKey && googleLoadedKey !== key) {
        // 更換新 Key 時清掉舊 script 與失敗狀態，允許即時重測
        document.querySelectorAll('script[src*="maps.googleapis.com/maps/api/js"]').forEach((el) => el.remove());
        try { if (global.google && global.google.maps) delete global.google.maps; } catch (_) {}
        googlePromise = null;
        googleAuthFailed = false;
      }
      if (googleAuthFailed && googleLoadedKey === key) {
        throw new Error('Google Maps API Key 驗證失敗或額度不足');
      }
      if (global.google && global.google.maps && global.google.maps.Map && googleLoadedKey === key) {
        return global.google.maps;
      }
      if (googlePromise && googleLoadedKey === key) return googlePromise;
      googleLoadedKey = key;
      googleAuthFailed = false;
      const prevHandler = global.gm_authFailure;
      global.gm_authFailure = () => {
        googleAuthFailed = true;
        if (typeof prevHandler === 'function') prevHandler();
        global.dispatchEvent(new CustomEvent('tur-gmaps-auth-failed'));
      };
      googlePromise = (async () => {
        const url = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&language=zh-TW&region=TW`;
        await loadScript(url, 9000);
        if (googleAuthFailed || !(global.google && global.google.maps && global.google.maps.Map)) {
          throw new Error('Google Maps API Key 驗證失敗或初始化異常');
        }
        return global.google.maps;
      })().catch((err) => {
        googlePromise = null;
        throw err;
      });
      return googlePromise;
    }

    async function testGoogleApiKey(apiKey) {
      const key = String(apiKey || '').trim();
      if (!key) return { ok: false, error: '尚未輸入 Google Maps API Key' };
      try {
        await loadGoogleMaps(key);
        // 建立隱藏測試容器初始化地圖，等待 1200ms 觀察是否觸發 gm_authFailure
        const probe = document.createElement('div');
        probe.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:120px;height:120px;visibility:hidden;';
        document.body.appendChild(probe);
        try {
          new global.google.maps.Map(probe, { center: { lat: 25.0726, lng: 121.5335 }, zoom: 12 });
          await new Promise((r) => setTimeout(r, 1200));
        } finally {
          probe.remove();
        }
        if (googleAuthFailed) {
          return { ok: false, error: 'Google Maps API Key 驗證失敗或額度不足（請檢查帳單、Maps JavaScript API 與網站白名單）' };
        }
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err?.message || 'Google Maps API Key 驗證失敗' };
      }
    }

    return { loadLeaflet, loadGoogleMaps, testGoogleApiKey, isGoogleAuthFailed: () => googleAuthFailed };
  })();

  /* ==========================================================================
   * 3. 統一雙引擎地圖封裝 (UnifiedMap: Leaflet & Google Maps)
   * ========================================================================== */
  class UnifiedMap {
    constructor(containerEl, opts = {}) {
      this.container = containerEl;
      this.opts = opts;
      this.engine = 'osm'; // 'google' | 'osm'
      this.map = null;
      this.fallbackReason = '';
      this._routeLayer = null;
      this._mileMarkers = [];
      this._stationMarkers = [];
      this._runnerMarkers = [];
      this._osmTileLayers = {};
      this._currentTile = 'road';
      this._onClickCb = null;
      this._gAuthListener = null;
    }

    async init(preferredEngine, apiKey, initialCenter = [25.0726, 121.5335], initialZoom = 13) {
      this.destroy();
      this.container.innerHTML = '';
      const wantGoogle = (preferredEngine === 'google' || (preferredEngine === 'auto' && Boolean(apiKey))) && Boolean(apiKey);
      if (wantGoogle) {
        try {
          await SdkLoader.loadGoogleMaps(apiKey);
          this._initGoogle(initialCenter, initialZoom);
          this.engine = 'google';
          this._gAuthListener = () => {
            if (this.engine === 'google') {
              this.fallbackReason = 'Google API Key 驗證失敗或額度不足，已自動切換為免費台灣/OSM 圖資';
              if (this.opts.onFallback) this.opts.onFallback(this.fallbackReason, { needReinitOsm: true });
            }
          };
          global.addEventListener('tur-gmaps-auth-failed', this._gAuthListener);
          return this.engine;
        } catch (err) {
          this.fallbackReason = `Google 地圖暫無法載入（${err.message || '連線異常'}），已自動啟用免費台灣/OSM 圖資`;
          if (this.opts.onFallback) this.opts.onFallback(this.fallbackReason);
        }
      }
      await SdkLoader.loadLeaflet();
      this._initLeaflet(initialCenter, initialZoom);
      this.engine = 'osm';
      return this.engine;
    }

    _initLeaflet(center, zoom) {
      const L = global.L;
      const map = L.map(this.container, { zoomControl: true, preferCanvas: true }).setView(center, zoom);
      const road = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap'
      });
      const sat = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 18,
        attribution: 'Tiles &copy; Esri'
      });
      const topo = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
        maxZoom: 17,
        attribution: '&copy; OpenTopoMap'
      });
      road.addTo(map);
      this._osmTileLayers = { road, sat, topo };
      this._currentTile = 'road';
      map.on('click', (e) => {
        if (this._onClickCb) this._onClickCb(e.latlng.lat, e.latlng.lng);
      });
      this.map = map;
      setTimeout(() => { try { map.invalidateSize(); } catch (_) {} }, 120);
    }

    _initGoogle(center, zoom) {
      const g = global.google.maps;
      const map = new g.Map(this.container, {
        center: { lat: center[0], lng: center[1] },
        zoom,
        mapTypeId: 'roadmap',
        streetViewControl: false,
        fullscreenControl: true,
        mapTypeControl: false
      });
      map.addListener('click', (e) => {
        if (this._onClickCb && e.latLng) this._onClickCb(e.latLng.lat(), e.latLng.lng());
      });
      this.map = map;
    }

    setLayerStyle(style) {
      this._currentTile = style;
      if (!this.map) return;
      if (this.engine === 'google') {
        const mapType = style === 'sat' ? 'hybrid' : (style === 'topo' ? 'terrain' : 'roadmap');
        this.map.setMapTypeId(mapType);
      } else {
        Object.values(this._osmTileLayers).forEach((tl) => {
          if (this.map.hasLayer(tl)) this.map.removeLayer(tl);
        });
        const next = this._osmTileLayers[style] || this._osmTileLayers.road;
        if (next) next.addTo(this.map);
      }
    }

    onClick(cb) { this._onClickCb = cb; }

    panTo(lat, lng, zoom = null) {
      if (!this.map || !isFinite(lat) || !isFinite(lng)) return;
      if (this.engine === 'google') {
        this.map.panTo({ lat, lng });
        if (zoom !== null) this.map.setZoom(zoom);
      } else {
        if (zoom !== null) this.map.setView([lat, lng], zoom, { animate: true });
        else this.map.panTo([lat, lng], { animate: true });
      }
    }

    fitPoints(pts) {
      if (!this.map || !pts || !pts.length) return;
      if (this.engine === 'google') {
        const g = global.google.maps;
        const bounds = new g.LatLngBounds();
        pts.forEach((p) => bounds.extend({ lat: p.lat, lng: p.lng }));
        this.map.fitBounds(bounds, 44);
      } else {
        const latlngs = pts.map((p) => [p.lat, p.lng]);
        this.map.fitBounds(latlngs, { padding: [36, 36], maxZoom: 16 });
      }
    }

    setRoute(points, opts = {}) {
      if (!points || points.length < 2) {
        this.setRoutes([]);
        return;
      }
      this.setRoutes([{ points, ...opts }]);
    }

    setRoutes(routeList = []) {
      if (!this.map) return;
      // 清除舊軌跡與里程標
      if (this._routeLayer) {
        if (this.engine === 'google') {
          this._routeLayer.forEach((pl) => pl.setMap(null));
        } else {
          this._routeLayer.remove();
        }
        this._routeLayer = null;
      }
      this._clearArray(this._mileMarkers);

      const valid = (routeList || []).filter((r) => r && Array.isArray(r.points) && r.points.length >= 2);
      if (!valid.length) return;

      if (this.engine === 'google') {
        const g = global.google.maps;
        const layers = [];
        valid.forEach((r) => {
          const color = r.color || '#0284c7';
          const dashed = Boolean(r.dashed);
          const dimmed = Boolean(r.dimmed);
          const path = r.points.map((p) => ({ lat: p.lat, lng: p.lng }));
          if (!dimmed) {
            layers.push(new g.Polyline({
              path, strokeColor: color, strokeOpacity: 0.24, strokeWeight: 9, map: this.map, clickable: false
            }));
          }
          layers.push(new g.Polyline({
            path,
            strokeColor: color,
            strokeOpacity: dimmed ? 0.45 : 0.95,
            strokeWeight: dimmed ? 3 : (r.weight || 4.5),
            map: this.map,
            clickable: false,
            icons: dashed ? [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: dimmed ? 0.6 : 1, scale: 3 }, offset: '0', repeat: '14px' }] : undefined
          }));
        });
        this._routeLayer = layers;
      } else {
        const L = global.L;
        const layers = [];
        valid.forEach((r) => {
          const color = r.color || '#0284c7';
          const dashed = Boolean(r.dashed);
          const dimmed = Boolean(r.dimmed);
          const latlngs = r.points.map((p) => [p.lat, p.lng]);
          if (!dimmed) {
            layers.push(L.polyline(latlngs, { color, weight: 9, opacity: 0.2, interactive: false }));
          }
          layers.push(L.polyline(latlngs, {
            color,
            weight: dimmed ? 3 : (r.weight || 4.5),
            opacity: dimmed ? 0.48 : 0.95,
            dashArray: dashed ? '10 6' : null,
            interactive: false
          }));
        });
        this._routeLayer = L.layerGroup(layers).addTo(this.map);
      }

      // 里程標記（僅針對未關閉 showMileTicks 之主焦點路線繪製，避免多線同時過密）
      valid.forEach((r) => {
        if (r.showMileTicks === false || r.dimmed) return;
        const pts = r.points;
        const totalKm = pts[pts.length - 1]?.cumKm || 0;
        if (totalKm <= 1) return;
        const step = totalKm <= 8 ? 1 : (totalKm <= 35 ? 5 : 10);
        for (let km = step; km < totalKm - step * 0.4; km += step) {
          const pt = Geo.pointAtKm(pts, km);
          if (!pt) continue;
          const m = this._createDotLabel(pt.lat, pt.lng, `${km}K`, '#0f172a', '#e2e8f0', 10, false);
          if (m) this._mileMarkers.push(m);
        }
      });
    }

    setStations(stationItems, onSelect) {
      this._clearArray(this._stationMarkers);
      if (!this.map || !stationItems || !stationItems.length) return;
      stationItems.forEach((st, idx) => {
        if (!isFinite(st.lat) || !isFinite(st.lng)) return;
        const isAux = Boolean(st.isAux);
        const color = isAux
          ? '#475569'
          : (st.stationType === 'finish'
            ? '#e11d48'
            : (st.stationType === 'lap' ? '#6366f1' : (st.stationCode === 'START' ? '#10b981' : '#0284c7')));
        const kmStr = st.kmLabel || (isFinite(Number(st.routeKm ?? st.distanceKm)) ? `${Number((st.routeKm ?? st.distanceKm) || 0)}K` : '');
        const cleanName = String(st.name || '').trim();
        const shortName = cleanName.length > 9 ? `${cleanName.slice(0, 9)}…` : cleanName;
        const defaultLabel = isAux
          ? `📍 ${shortName}${kmStr ? ` (${kmStr})` : ''}`
          : `${st.stationCode}${shortName && shortName.toUpperCase() !== String(st.stationCode || '').toUpperCase() ? ' ' + shortName : ''}${kmStr ? ` (${kmStr})` : ''}`;
        const label = st.badgeText || defaultLabel;
        // 交錯微調垂直偏移避免相鄰站點標籤重疊
        const yOffset = isAux ? (idx % 2 === 0 ? -18 : 16) : 0;
        const m = this._createBadgeMarker(st.lat, st.lng, {
          text: label,
          bg: st.selected ? '#f59e0b' : color,
          fg: st.selected ? '#0f172a' : '#ffffff',
          border: st.selected ? '#fef08a' : (isAux ? '#cbd5e1' : '#ffffff'),
          zIndex: st.selected ? 750 : (isAux ? 300 : 450),
          pulse: Boolean(st.selected),
          small: isAux,
          yOffset,
          title: `${isAux ? '📍 輔助標示點' : `📡 ${st.stationCode}`} ${cleanName} (${kmStr})`,
          onClick: () => { if (onSelect) onSelect(st); }
        });
        if (m) this._stationMarkers.push(m);
      });
    }

    openPopup(lat, lng, htmlContent) {
      if (!this.map || !isFinite(lat) || !isFinite(lng)) return;
      try {
        if (this.engine === 'google') {
          const g = global.google.maps;
          if (!this._gInfoWindow) this._gInfoWindow = new g.InfoWindow();
          this._gInfoWindow.setContent(htmlContent);
          this._gInfoWindow.setPosition({ lat, lng });
          this._gInfoWindow.open(this.map);
        } else {
          const L = global.L;
          if (this._lPopup) {
            try { this.map.closePopup(this._lPopup); } catch (_) {}
          }
          this._lPopup = L.popup({ closeButton: true, autoPan: true, offset: [0, -10], maxWidth: 280 })
            .setLatLng([lat, lng])
            .setContent(htmlContent)
            .openOn(this.map);
        }
      } catch (_) {}
    }

    setRunners(runnerItems, onSelect) {
      this._clearArray(this._runnerMarkers);
      if (!this.map || !runnerItems || !runnerItems.length) return;
      const dense = runnerItems.length > 80;
      runnerItems.forEach((r) => {
        if (!isFinite(r.lat) || !isFinite(r.lng)) return;
        const showLabel = r.selected || r.pinned || r.isLeader || !dense;
        const color = r.status === 'finished'
          ? '#10b981'
          : (r.status === 'dnf' ? '#ef4444' : (r.selected || r.pinned ? '#f59e0b' : (r.isLeader ? '#eab308' : (r.catColor || '#0ea5e9'))));
        const z = r.selected ? 950 : (r.pinned ? 880 : (r.isLeader ? 820 : 500));
        const m = showLabel
          ? this._createBadgeMarker(r.lat, r.lng, {
              text: `${r.bib}${r.pinned ? '★' : ''}`,
              bg: color,
              fg: (r.selected || r.pinned || r.isLeader) ? '#0f172a' : '#ffffff',
              border: '#ffffff',
              zIndex: z,
              pulse: Boolean(r.selected || r.pinned),
              small: true,
              title: `${r.bib} ${r.name} (${r.estKm}km)`,
              onClick: () => { if (onSelect) onSelect(r); }
            })
          : this._createSimpleDot(r.lat, r.lng, color, z, `${r.bib} ${r.name}`, () => { if (onSelect) onSelect(r); });
        if (m) this._runnerMarkers.push(m);
      });
    }

    _createDotLabel(lat, lng, text, fg, bg) {
      if (this.engine === 'google') {
        const g = global.google.maps;
        return new g.Marker({
          position: { lat, lng },
          map: this.map,
          clickable: false,
          icon: { path: g.SymbolPath.CIRCLE, scale: 4, fillColor: '#ffffff', fillOpacity: 1, strokeColor: '#0284c7', strokeWeight: 2 },
          label: { text, color: fg, fontSize: '11px', fontWeight: '700', className: 'tur-gmap-km-label' },
          zIndex: 100
        });
      }
      const L = global.L;
      const icon = L.divIcon({
        className: 'tur-map-km-tick',
        html: `<div style="display:inline-flex;align-items:center;gap:3px;transform:translate(-6px,-8px);pointer-events:none;">
          <span style="width:8px;height:8px;border-radius:999px;background:#fff;border:2px solid #0284c7;display:inline-block;"></span>
          <span style="background:${bg};color:${fg};padding:0 4px;border-radius:4px;font-size:10px;font-weight:800;border:1px solid #cbd5e1;white-space:nowrap;">${C.escapeHtml(text)}</span>
        </div>`,
        iconSize: [0, 0]
      });
      return L.marker([lat, lng], { icon, interactive: false, zIndexOffset: 50 }).addTo(this.map);
    }

    _createSimpleDot(lat, lng, color, zIndex, title, onClick) {
      if (this.engine === 'google') {
        const g = global.google.maps;
        const m = new g.Marker({
          position: { lat, lng },
          map: this.map,
          title,
          zIndex,
          icon: { path: g.SymbolPath.CIRCLE, scale: 6, fillColor: color, fillOpacity: 0.95, strokeColor: '#ffffff', strokeWeight: 2 }
        });
        if (onClick) m.addListener('click', onClick);
        return m;
      }
      const L = global.L;
      const m = L.circleMarker([lat, lng], {
        radius: 6, fillColor: color, fillOpacity: 0.95, color: '#ffffff', weight: 2
      }).addTo(this.map);
      if (title) m.bindTooltip(C.escapeHtml(title), { direction: 'top', offset: [0, -6] });
      if (onClick) m.on('click', onClick);
      return m;
    }

    _createBadgeMarker(lat, lng, opt) {
      if (this.engine === 'google') {
        const g = global.google.maps;
        const m = new g.Marker({
          position: { lat, lng },
          map: this.map,
          title: opt.title || opt.text,
          zIndex: opt.zIndex || 500,
          icon: {
            path: g.SymbolPath.CIRCLE,
            scale: opt.small ? 9 : 11,
            fillColor: opt.bg,
            fillOpacity: 1,
            strokeColor: opt.border || '#ffffff',
            strokeWeight: opt.pulse ? 3.5 : 2
          },
          label: {
            text: String(opt.text || '').slice(0, 10),
            color: opt.fg || '#ffffff',
            fontSize: opt.small ? '10px' : '11px',
            fontWeight: '800'
          }
        });
        if (opt.onClick) m.addListener('click', opt.onClick);
        return m;
      }
      const L = global.L;
      const pad = opt.small ? '1px 6px' : '2px 7px';
      const fs = opt.small ? '10px' : '11px';
      const yOff = Number(opt.yOffset || 0);
      const shadow = opt.pulse
        ? `0 0 0 4px rgba(245,158,11,0.45), 0 3px 10px rgba(15,23,42,0.45)`
        : `0 2px 6px rgba(15,23,42,0.35)`;
      const icon = L.divIcon({
        className: 'tur-map-badge-wrap',
        html: `<div style="transform:translate(-50%,calc(-50% + ${yOff}px));display:inline-flex;align-items:center;justify-content:center;padding:${pad};border-radius:999px;background:${opt.bg};color:${opt.fg};border:2px solid ${opt.border};font-size:${fs};font-weight:900;white-space:nowrap;box-shadow:${shadow};cursor:pointer;font-family:ui-monospace,sans-serif;">${C.escapeHtml(opt.text)}</div>`,
        iconSize: [0, 0]
      });
      const m = L.marker([lat, lng], { icon, zIndexOffset: opt.zIndex || 500 }).addTo(this.map);
      if (opt.title) m.bindTooltip(C.escapeHtml(opt.title), { direction: 'top', offset: [0, -10] });
      if (opt.onClick) m.on('click', opt.onClick);
      return m;
    }

    _clearArray(arr) {
      while (arr.length) {
        const item = arr.pop();
        try {
          if (this.engine === 'google') item.setMap(null);
          else item.remove();
        } catch (_) {}
      }
    }

    destroy() {
      if (this._gAuthListener) {
        global.removeEventListener('tur-gmaps-auth-failed', this._gAuthListener);
        this._gAuthListener = null;
      }
      this._clearArray(this._mileMarkers);
      this._clearArray(this._stationMarkers);
      this._clearArray(this._runnerMarkers);
      if (this._routeLayer) {
        try {
          if (this.engine === 'google') this._routeLayer.forEach((p) => p.setMap(null));
          else this._routeLayer.remove();
        } catch (_) {}
        this._routeLayer = null;
      }
      if (this._gInfoWindow) {
        try { this._gInfoWindow.close(); } catch (_) {}
        this._gInfoWindow = null;
      }
      if (this.map) {
        try {
          if (this.engine === 'google' && global.google?.maps?.event?.clearInstanceListeners) {
            global.google.maps.event.clearInstanceListeners(this.map);
          } else if (this.engine === 'osm') {
            this.map.remove();
          }
        } catch (_) {}
        this.map = null;
      }
    }
  }

  /* ==========================================================================
   * 4. 晶片感應即時動態推估引擎（完全對齊 TurCore.computeLeaderboard）
   * ========================================================================== */
  function computeLiveMapModel({ event, categories, stations, participants, timingLogs, mode = 'estimated', nowMs = (C.getSyncedNow ? C.getSyncedNow() : Date.now()), focusCatId = 'all' }) {
    const route = Geo.parseEventRouteConfig(event);
    const catRouteMap = (route && route.categoryRoutes && typeof route.categoryRoutes === 'object') ? route.categoryRoutes : {};
    const hasMasterRoute = Boolean(route && Array.isArray(route.points) && route.points.length >= 2);
    const firstCatRoute = Object.values(catRouteMap)[0] || null;
    const primaryRoute = hasMasterRoute ? route : firstCatRoute;
    const hasRoute = Boolean(primaryRoute && primaryRoute.points.length >= 2);
    const routeTotalKm = hasRoute ? primaryRoute.routeTotalKm : 0;
    const isLap = event.raceType === 'lap_timed';

    const officialParts = (participants || []).filter((p) =>
      p.eventId === event.eventId &&
      String(p.payStatus || '').toUpperCase() === 'PAID' &&
      Boolean(String(p.bibNumber || '').trim())
    );
    const evCats = (categories || [])
      .filter((c) => c.eventId === event.eventId)
      .sort((a, b) => isLap
        ? (Number(b.timeLimitHours || 0) - Number(a.timeLimitHours || 0) || Number(b.distanceKm || 0) - Number(a.distanceKm || 0))
        : (Number(b.distanceKm || 0) - Number(a.distanceKm || 0) || Number(b.timeLimitHours || 0) - Number(a.timeLimitHours || 0)));
    const evRaceStations = (stations || [])
      .filter((s) => s.eventId === event.eventId && String(s.stationCode).toUpperCase() !== 'CHECKIN')
      .sort((a, b) => Number(a.orderIndex) - Number(b.orderIndex));

    const maxCatDist = evCats.reduce((m, c) => Math.max(m, Number(c.distanceKm || 0)), 0);
    const refTotalKm = Math.max(routeTotalKm, maxCatDist, evRaceStations.reduce((m, s) => Math.max(m, Number(s.distanceKm || 0)), 0), 1);

    // 將每個站點映射至 (lat, lng, routeKm)
    const mapStations = [];
    if (hasRoute) {
      const hasExplicitStart = evRaceStations.some((s) => String(s.stationCode).toUpperCase() === 'START' || Number(s.routeKm ?? s.distanceKm ?? -1) === 0);
      if (!hasExplicitStart) {
        mapStations.push({
          stationId: '__START__',
          stationCode: 'START',
          name: '起跑點',
          stationType: 'start',
          distanceKm: 0,
          routeKm: 0,
          lat: primaryRoute.points[0].lat,
          lng: primaryRoute.points[0].lng,
          cutoffTime: '',
          passedCount: 0,
          headingCount: 0,
          atCount: 0,
          recentRunners: [],
          isVirtualStart: true
        });
      }
    }

    evRaceStations.forEach((st) => {
      const explicitLat = Number(st.lat);
      const explicitLng = Number(st.lng);
      const hasCoord = st.lat !== '' && st.lat !== undefined && st.lat !== null && isFinite(explicitLat) &&
        st.lng !== '' && st.lng !== undefined && st.lng !== null && isFinite(explicitLng) &&
        (Math.abs(explicitLat) > 0.001 || Math.abs(explicitLng) > 0.001);
      const rawDistKm = Number(st.distanceKm || 0);
      let routeKm = (st.routeKm !== '' && st.routeKm !== undefined && st.routeKm !== null && isFinite(Number(st.routeKm)))
        ? Number(st.routeKm)
        : (hasRoute ? Math.min(routeTotalKm, (rawDistKm / refTotalKm) * routeTotalKm) : rawDistKm);
      let lat = hasCoord ? explicitLat : null;
      let lng = hasCoord ? explicitLng : null;
      if (hasRoute && !hasCoord) {
        const pt = Geo.pointAtKm(primaryRoute.points, isLap ? 0 : routeKm);
        if (pt) { lat = pt.lat; lng = pt.lng; routeKm = pt.km; }
      }
      mapStations.push({
        ...st,
        distanceKm: rawDistKm,
        routeKm: Number(routeKm.toFixed(2)),
        lat,
        lng,
        cutoffTime: String(st.cutoffTime || ''),
        passedCount: 0,
        headingCount: 0,
        atCount: 0,
        recentRunners: []
      });
    });

    const stByCode = new Map(mapStations.map((s) => [String(s.stationCode).toUpperCase(), s]));
    const virtualStartObj = mapStations.find((s) => s.isVirtualStart) || null;

    // 預先建立「各分組應經站點順序」與「顏色表」
    const catStationCodeSets = new Map();
    const catMapStationsSeq = new Map();
    const catColorMap = new Map();
    evCats.forEach((c) => {
      const customCr = catRouteMap[c.catId] || null;
      catColorMap.set(c.catId, Geo.getCategoryRouteColor(c.catId, evCats, customCr?.color || ''));
      const catSts = (!isLap && C.getCategoryStationRoute)
        ? C.getCategoryStationRoute(c, evRaceStations, { includeCheckin: false })
        : evRaceStations;
      const codeSet = new Set(catSts.map((s) => String(s.stationCode || '').toUpperCase()));
      catStationCodeSets.set(c.catId, codeSet);
      const seq = [];
      if (virtualStartObj && !codeSet.has('START')) seq.push(virtualStartObj);
      catSts.forEach((s) => {
        const m = stByCode.get(String(s.stationCode || '').toUpperCase());
        if (m) seq.push(m);
      });
      catMapStationsSeq.set(c.catId, seq.length ? seq : mapStations);
    });

    const getRunnerRoute = (catId) => {
      const cr = catRouteMap[catId];
      if (cr && Array.isArray(cr.points) && cr.points.length >= 2) return cr;
      return hasMasterRoute ? route : primaryRoute;
    };

    const lbRows = C.computeLeaderboard({
      event, categories: evCats, stations: evRaceStations, participants: officialParts, timingLogs
    });
    const analytics = C.computeEventProgressAnalytics({
      event, categories: evCats, stations: evRaceStations, participants: officialParts, timingLogs
    });
    const anaByPid = new Map(analytics.runners.map((r) => [r.participant.participantId, r]));

    // 計算組別平均配速作為沒有個人區段配速時的參考值
    const DEFAULT_PACE_SEC_PER_KM = 420; // 7'00"/km
    const runnerModels = lbRows.map((lb, idx) => {
      const p = lb.participant;
      const cat = lb.category;
      const ana = anaByPid.get(p.participantId);
      const stage = ana ? ana.stage : lb.status;
      const startDt = C.parseDateTime(lb.effectiveStartStr);
      const startMs = startDt ? startDt.getTime() : null;
      const countForFocusStats = (focusCatId === 'all' || !focusCatId || p.catId === focusCatId);
      const runnerRoute = getRunnerRoute(p.catId);
      const hasRunnerRoute = Boolean(runnerRoute && runnerRoute.points && runnerRoute.points.length >= 2);
      const runnerRouteTotalKm = hasRunnerRoute ? runnerRoute.routeTotalKm : 0;
      const hasCustomCatGpx = Boolean(catRouteMap[p.catId] && catRouteMap[p.catId].points.length >= 2);
      const catColor = catColorMap.get(p.catId) || '#0ea5e9';
      const runnerSeq = catMapStationsSeq.get(p.catId) || mapStations;

      let lastStationCode = '';
      let lastStationName = '尚未通過計時站';
      let lastStationTimeStr = '';
      let lastSensedMs = startMs;
      let lastRouteKm = 0;
      let lastOfficialKm = 0;
      let nextStation = null;
      let estRouteKm = 0;
      let estDisplayKm = 0;
      let waitingNextStation = false;
      let stalledMinutes = 0;
      let paceSecPerKm = DEFAULT_PACE_SEC_PER_KM;

      // 取得有效配速（安全夾制於 3'00" ~ 20'00"/km）
      const clampPace = (sec) => Math.max(180, Math.min(1200, Math.round(sec)));

      if (isLap) {
        const lapDist = Math.max(0.1, Number(event.lapDistanceKm || runnerRouteTotalKm || 1));
        const lastSp = lb.splitDetails.length ? lb.splitDetails[lb.splitDetails.length - 1] : null;
        if (lastSp) {
          lastStationCode = 'LAP';
          lastStationName = `第 ${lb.lapCount} 圈完成`;
          lastStationTimeStr = lastSp.time;
          const dt = C.parseDateTime(lastSp.fullTime);
          if (dt) lastSensedMs = dt.getTime();
          if (lastSp.segSec > 0) paceSecPerKm = clampPace(lastSp.segSec / lapDist);
          else if (lb.avgLapSec > 0) paceSecPerKm = clampPace(lb.avgLapSec / lapDist);
          lastOfficialKm = lb.totalDistanceKm;
        }
        const lapSt = stByCode.get('LAP') || mapStations[0] || null;
        nextStation = lapSt;

        if (stage === 'finished' || stage === 'dnf') {
          estRouteKm = 0;
          estDisplayKm = lb.totalDistanceKm;
        } else if (stage === 'on_track' && mode === 'estimated' && lastSensedMs && nowMs > lastSensedMs) {
          const dtSec = (nowMs - lastSensedMs) / 1000;
          stalledMinutes = Math.floor(dtSec / 60);
          const rawInLapKm = dtSec / paceSecPerKm;
          const maxInLap = Math.max(0.05, lapDist - 0.1);
          if (rawInLapKm >= maxInLap) {
            waitingNextStation = true;
            estRouteKm = hasRunnerRoute ? (maxInLap / lapDist) * runnerRouteTotalKm : maxInLap;
            estDisplayKm = Number((lastOfficialKm + maxInLap).toFixed(2));
          } else {
            estRouteKm = hasRunnerRoute ? (rawInLapKm / lapDist) * runnerRouteTotalKm : rawInLapKm;
            estDisplayKm = Number((lastOfficialKm + rawInLapKm).toFixed(2));
          }
        } else {
          estRouteKm = 0;
          estDisplayKm = lb.totalDistanceKm;
        }
        if (countForFocusStats && lapSt && lb.lapCount > 0) {
          lapSt.passedCount++;
          if (stage === 'on_track') lapSt.atCount++;
          lapSt.recentRunners.push({ bib: p.bibNumber, name: p.name, time: lastStationTimeStr, km: lb.totalDistanceKm });
        }
      } else {
        // 距離賽：依「該選手所屬組別之應經站點順序」找出最後通過站點與下一站
        const lastSp = lb.splitDetails.length ? lb.splitDetails[lb.splitDetails.length - 1] : null;
        const catTotalDist = Math.max(Number(cat.distanceKm || 0), refTotalKm, 1);
        const toRunnerRouteKm = (stObj, fallbackOffKm) => {
          if (hasCustomCatGpx && hasRunnerRoute) {
            const off = Number(stObj?.distanceKm || fallbackOffKm || 0);
            if (String(stObj?.stationCode || '').toUpperCase() === 'FINISH') return runnerRouteTotalKm;
            return Math.min(runnerRouteTotalKm, (off / Math.max(Number(cat.distanceKm || 0), 0.1)) * runnerRouteTotalKm);
          }
          return stObj ? stObj.routeKm : (hasRunnerRoute ? Math.min(runnerRouteTotalKm, (Number(fallbackOffKm || 0) / refTotalKm) * runnerRouteTotalKm) : Number(fallbackOffKm || 0));
        };

        let lastIdxInSeq = 0;
        if (lastSp) {
          lastStationCode = lastSp.code;
          lastStationName = lastSp.name;
          lastStationTimeStr = lastSp.time;
          const dt = C.parseDateTime(lastSp.fullTime);
          if (dt) lastSensedMs = dt.getTime();
          const stObj = stByCode.get(String(lastSp.code).toUpperCase());
          if (stObj) {
            lastRouteKm = toRunnerRouteKm(stObj, lb.totalDistanceKm);
            const foundIdx = runnerSeq.indexOf(stObj);
            if (foundIdx >= 0) lastIdxInSeq = foundIdx;
          }
          lastOfficialKm = lb.totalDistanceKm;
          if (lastSp.segSec > 0 && lastSp.segPace && lastSp.segPace !== '--:--') {
            const m = String(lastSp.segPace).match(/^(\d+):(\d+)/);
            if (m) paceSecPerKm = clampPace(Number(m[1]) * 60 + Number(m[2]));
          } else if (lastSp.cumSec > 0 && lastOfficialKm > 0) {
            paceSecPerKm = clampPace(lastSp.cumSec / lastOfficialKm);
          }
        } else {
          lastStationCode = 'START';
          lastStationName = startMs && nowMs >= startMs ? '已起跑（尚未過首站）' : '起跑待機';
          lastIdxInSeq = (runnerSeq[0] && (runnerSeq[0].isVirtualStart || String(runnerSeq[0].stationCode).toUpperCase() === 'START')) ? 0 : -1;
        }

        // 累計各站通過人數（焦點單組時僅計該組，全組模式計全體）
        if (countForFocusStats) {
          lb.splitDetails.forEach((sp) => {
            const stObj = stByCode.get(String(sp.code).toUpperCase());
            if (stObj) {
              stObj.passedCount++;
              stObj.recentRunners.push({ bib: p.bibNumber, name: p.name, time: sp.time, km: stObj.distanceKm });
            }
          });
        }

        nextStation = (lastIdxInSeq + 1 >= 0 && lastIdxInSeq + 1 < runnerSeq.length)
          ? runnerSeq[lastIdxInSeq + 1]
          : null;

        if (stage === 'finished') {
          const finSt = runnerSeq[runnerSeq.length - 1] || stByCode.get('FINISH');
          estRouteKm = hasCustomCatGpx ? runnerRouteTotalKm : (finSt ? finSt.routeKm : runnerRouteTotalKm);
          estDisplayKm = lb.totalDistanceKm;
        } else if (stage === 'dnf') {
          estRouteKm = lastRouteKm;
          estDisplayKm = lastOfficialKm;
        } else if (stage === 'on_track') {
          if (countForFocusStats) {
            const curStObj = stByCode.get(String(lastStationCode).toUpperCase()) || runnerSeq[0];
            if (curStObj) curStObj.atCount++;
            if (nextStation) nextStation.headingCount++;
          }

          if (lastSensedMs && nowMs > lastSensedMs) {
            stalledMinutes = Math.floor((nowMs - lastSensedMs) / 60000);
          }
          if (mode === 'estimated' && lastSensedMs && nowMs > lastSensedMs) {
            const dtSec = (nowMs - lastSensedMs) / 1000;
            const deltaKm = dtSec / paceSecPerKm;
            const rawOfficialKm = lastOfficialKm + deltaKm;
            const denomKm = hasCustomCatGpx ? Math.max(Number(cat.distanceKm || 0), 0.1) : catTotalDist;
            const scale = (hasRunnerRoute && denomKm > 0) ? (runnerRouteTotalKm / denomKm) : 1;
            const rawRouteKm = lastRouteKm + deltaKm * scale;
            const nextRouteKm = nextStation ? toRunnerRouteKm(nextStation, nextStation.distanceKm) : runnerRouteTotalKm;

            if (nextStation && nextRouteKm > lastRouteKm) {
              // 嚴格鎖定於實質站點區間：未感應下一站前，最高封頂停留在「下一站里程 - 0.1 km」
              const capRouteKm = Math.max(lastRouteKm, nextRouteKm - 0.1);
              const nextOff = Number(nextStation.distanceKm || nextRouteKm);
              const capOffKm = Math.max(lastOfficialKm, nextOff - 0.1);
              if (rawRouteKm >= capRouteKm || rawOfficialKm >= capOffKm) {
                waitingNextStation = true;
                estRouteKm = capRouteKm;
                estDisplayKm = Number(capOffKm.toFixed(2));
              } else {
                estRouteKm = rawRouteKm;
                estDisplayKm = Number(Math.min(capOffKm, rawOfficialKm).toFixed(2));
              }
            } else {
              // 無下一站資訊時亦絕不超前於終點（鎖定於終點前 0.1 km，待實際感應完賽）
              const maxFinRoute = Math.max(lastRouteKm, runnerRouteTotalKm - 0.1);
              const maxFinOff = Math.max(lastOfficialKm, Number(cat.distanceKm || refTotalKm) - 0.1);
              if (rawRouteKm >= maxFinRoute || rawOfficialKm >= maxFinOff) {
                waitingNextStation = true;
                estRouteKm = hasRunnerRoute ? maxFinRoute : maxFinOff;
                estDisplayKm = Number(maxFinOff.toFixed(2));
              } else {
                estRouteKm = hasRunnerRoute ? Math.min(maxFinRoute, rawRouteKm) : rawRouteKm;
                estDisplayKm = Number(Math.min(maxFinOff, rawOfficialKm).toFixed(2));
              }
            }
          } else {
            estRouteKm = lastRouteKm;
            estDisplayKm = lastOfficialKm;
          }
        } else {
          estRouteKm = 0;
          estDisplayKm = 0;
        }
      }

      // 轉換為地圖經緯度（同點多人微幅散開，避免完全重疊點不到）
      let lat = null;
      let lng = null;
      if (hasRunnerRoute) {
        const pt = Geo.pointAtKm(runnerRoute.points, estRouteKm);
        if (pt) {
          lat = pt.lat;
          lng = pt.lng;
        }
      } else {
        const stFallback = stByCode.get(String(lastStationCode).toUpperCase()) || runnerSeq[0] || mapStations[0];
        if (stFallback && isFinite(stFallback.lat) && isFinite(stFallback.lng)) {
          lat = stFallback.lat;
          lng = stFallback.lng;
        }
      }
      if (lat !== null && lng !== null && (mode === 'exact' || stage === 'finished' || stage === 'checked_in' || waitingNextStation)) {
        const angle = (idx * 2.39996) % (Math.PI * 2);
        const radius = 0.00018 * (1 + (idx % 3) * 0.45);
        lat = Number((lat + Math.cos(angle) * radius).toFixed(6));
        lng = Number((lng + Math.sin(angle) * radius).toFixed(6));
      }

      // 異常停滯警示（戰情室專用：在途且距上次感應超過 150 分鐘）
      const isStalledAlert = stage === 'on_track' && stalledMinutes >= 150;
      const nextTargetKm = nextStation ? Number(nextStation.distanceKm || nextStation.routeKm || 0) : null;
      const remainToNextKm = (stage === 'finished' || stage === 'dnf')
        ? 0
        : (nextTargetKm !== null && isFinite(nextTargetKm)
          ? Number(Math.max(0, nextTargetKm >= estDisplayKm
            ? (nextTargetKm - estDisplayKm)
            : (Math.abs(nextTargetKm - lastOfficialKm) - Math.max(0, estDisplayKm - lastOfficialKm))).toFixed(2))
          : null);

      return {
        participantId: p.participantId,
        bib: String(p.bibNumber),
        name: p.name,
        gender: p.gender || '',
        groupName: p.groupName || '',
        catId: p.catId,
        catName: cat.name,
        catColor,
        catDistanceKm: Number(cat.distanceKm || 0),
        status: stage,
        liveOverallRank: ana ? ana.liveOverallRank : null,
        liveCatRank: ana ? ana.liveCatRank : null,
        lapCount: lb.lapCount || 0,
        lastStationCode,
        lastStationName,
        lastStationTime: lastStationTimeStr,
        nextStationCode: nextStation ? nextStation.stationCode : '',
        nextStationName: nextStation ? nextStation.name : '',
        remainToNextKm,
        estKm: Number(estDisplayKm.toFixed(2)),
        estRouteKm: Number(estRouteKm.toFixed(2)),
        officialKm: Number(lastOfficialKm.toFixed(2)),
        paceStr: C.formatPace(paceSecPerKm, 1),
        etaTimeStr: lb.etaTimeStr || '',
        waitingNextStation,
        stalledMinutes,
        isStalledAlert,
        lat,
        lng,
        steps: ana ? (ana.steps || []) : [],
        splitDetails: lb.splitDetails || [],
        missingStations: lb.missingStations || []
      };
    });

    // 各站最新過站名單依時間倒序
    mapStations.forEach((st) => {
      st.recentRunners.sort((a, b) => String(b.time || '').localeCompare(String(a.time || '')));
    });

    // 依焦點組別過濾顯示站點
    const visibleStations = (focusCatId && focusCatId !== 'all' && !isLap && catStationCodeSets.has(focusCatId))
      ? mapStations.filter((s) => s.isVirtualStart || String(s.stationCode).toUpperCase() === 'START' || catStationCodeSets.get(focusCatId).has(String(s.stationCode).toUpperCase()))
      : mapStations;

    // 決定目前地圖應繪製的軌跡清單（單組分色聚焦 / 全組多色疊加）
    const activeRoutes = [];
    if (focusCatId && focusCatId !== 'all') {
      const catObj = evCats.find((c) => c.catId === focusCatId);
      const customCr = catRouteMap[focusCatId];
      const color = catColorMap.get(focusCatId) || route?.color || '#0284c7';
      if (customCr && customCr.points.length >= 2) {
        activeRoutes.push({
          key: `cat:${focusCatId}`,
          catId: focusCatId,
          name: catObj?.name || customCr.name || '分組路線',
          points: customCr.points,
          color,
          dashed: isLap,
          showMileTicks: true,
          isCustom: true
        });
      } else if (hasMasterRoute) {
        activeRoutes.push({
          key: `master:${focusCatId}`,
          catId: focusCatId,
          name: catObj?.name || route.name || '賽道主軌跡',
          points: route.points,
          color,
          dashed: isLap,
          showMileTicks: true,
          isCustom: false
        });
      } else if (primaryRoute && primaryRoute.points?.length >= 2) {
        activeRoutes.push({
          key: `fallback:${focusCatId}`,
          catId: focusCatId,
          name: catObj?.name || primaryRoute.name || '賽道軌跡',
          points: primaryRoute.points,
          color,
          dashed: isLap,
          showMileTicks: true,
          isCustom: false
        });
      }
    } else {
      const customEntries = evCats
        .filter((c) => catRouteMap[c.catId] && catRouteMap[c.catId].points.length >= 2)
        .map((c) => ({
          cat: c,
          cr: catRouteMap[c.catId],
          color: catColorMap.get(c.catId) || '#0284c7'
        }));
      const someUseMaster = evCats.some((c) => !(catRouteMap[c.catId] && catRouteMap[c.catId].points.length >= 2));
      if (hasMasterRoute && (!customEntries.length || someUseMaster)) {
        activeRoutes.push({
          key: 'master',
          catId: '__MASTER__',
          name: route.name || '全場共用主軌跡',
          points: route.points,
          color: route.color || '#0284c7',
          dashed: isLap,
          showMileTicks: true,
          isCustom: false
        });
      }
      customEntries.forEach((entry, idx) => {
        activeRoutes.push({
          key: `cat:${entry.cat.catId}`,
          catId: entry.cat.catId,
          name: entry.cat.name,
          points: entry.cr.points,
          color: entry.color,
          dashed: isLap,
          showMileTicks: activeRoutes.length === 0 && idx === 0,
          isCustom: true
        });
      });
    }

    // 輔助標示點（折返點、補給站等，純地圖顯示，不影響 NFC 計時站）
    const auxBasePoints = (activeRoutes[0]?.points?.length >= 2) ? activeRoutes[0].points : (primaryRoute?.points || []);
    const auxStations = (auxBasePoints.length >= 2 && Array.isArray(route?.auxMarkers))
      ? route.auxMarkers.map((am, idx) => {
          const pt = Geo.pointAtKm(auxBasePoints, Number(am.km || 0));
          return {
            stationId: am.id || `AUX-${idx + 1}`,
            stationCode: 'AUX',
            name: am.name || '輔助標示點',
            stationType: 'aux',
            distanceKm: Number(am.km || 0),
            routeKm: Number(am.km || 0),
            lat: pt ? pt.lat : null,
            lng: pt ? pt.lng : null,
            isAux: true,
            passedCount: 0,
            headingCount: 0,
            recentRunners: []
          };
        }).filter((a) => isFinite(a.lat) && isFinite(a.lng))
      : [];

    return {
      route,
      hasRoute,
      hasMasterRoute,
      categoryRoutes: catRouteMap,
      activeRoutes,
      catColorMap: Object.fromEntries(catColorMap.entries()),
      routeTotalKm,
      refTotalKm,
      isLap,
      focusCatId,
      stations: mapStations,
      visibleStations,
      auxStations,
      runners: runnerModels,
      summary: analytics.summary,
      categories: evCats
    };
  }

  /* ==========================================================================
   * 5. 公開即時地圖與戰情室地圖元件 (mountPublicLiveMap)
   * ========================================================================== */
  const _activeInstances = new WeakMap();
  const _activeCleanups = new Set();

  function registerActiveCleanup(hostEl, cleanupFn) {
    const wrapped = () => {
      _activeCleanups.delete(wrapped);
      try { cleanupFn(); } catch (_) {}
    };
    _activeInstances.set(hostEl, { cleanup: wrapped });
    _activeCleanups.add(wrapped);
    return wrapped;
  }

  function unmount(hostEl) {
    if (!hostEl) return;
    const prev = _activeInstances.get(hostEl);
    if (prev && prev.cleanup) {
      prev.cleanup();
      _activeInstances.delete(hostEl);
    }
  }

  function unmountAll() {
    const list = [..._activeCleanups];
    _activeCleanups.clear();
    list.forEach((fn) => { try { fn(); } catch (_) {} });
  }

  function loadPinnedSet(eventId) {
    try {
      const arr = JSON.parse(localStorage.getItem(`TUR_MAP_PINS_${eventId}`) || '[]');
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (_) { return new Set(); }
  }
  function savePinnedSet(eventId, set) {
    try { localStorage.setItem(`TUR_MAP_PINS_${eventId}`, JSON.stringify([...set])); } catch (_) {}
  }

  function mountPublicLiveMap(App, hostEl, { event, categories, stations, participants, timingLogs, warRoom = false }) {
    if (!hostEl || !event) return;
    // 銷毀同容器前一個實例與計時器
    const prev = _activeInstances.get(hostEl);
    if (prev && prev.cleanup) prev.cleanup();

    const mapCfg = App.getMapSettings ? App.getMapSettings() : { enableLiveMap: true, mapProvider: 'auto', googleMapsApiKey: '', allowPublicMapSwitch: true, mapPollSeconds: 30 };
    const evCatsSorted = (categories || [])
      .filter((c) => c.eventId === event.eventId)
      .sort((a, b) => event.raceType === 'lap_timed'
        ? (Number(b.timeLimitHours || 0) - Number(a.timeLimitHours || 0) || Number(b.distanceKm || 0) - Number(a.distanceKm || 0))
        : (Number(b.distanceKm || 0) - Number(a.distanceKm || 0) || Number(b.timeLimitHours || 0) - Number(a.timeLimitHours || 0)));
    const highestCat = C.pickHighestCategory ? C.pickHighestCategory(event, evCatsSorted) : evCatsSorted[0];

    const routeCheck = Geo.parseEventRouteConfig(event);
    const hasCustomCatRoutesInit = Boolean(routeCheck && routeCheck.categoryRoutes && Object.keys(routeCheck.categoryRoutes).length > 0);
    const hasCoords = Boolean(routeCheck) || (stations || []).some((s) => s.eventId === event.eventId && s.lat !== '' && isFinite(Number(s.lat)) && Number(s.lat) !== 0);

    const localState = {
      mode: 'estimated', // 'estimated' | 'exact'
      catId: (evCatsSorted.length > 1 && hasCustomCatRoutesInit) ? 'all' : (highestCat?.catId || 'all'),
      statusFilter: 'all',
      search: '',
      layerStyle: 'road',
      provider: mapCfg.mapProvider || 'auto',
      autoRefresh: true,
      mapCollapsed: false,
      focusType: 'runner', // 'runner' | 'station'
      focusId: '',
      pinned: loadPinnedSet(event.eventId),
      lastFeedTime: C.formatDateTime().slice(11),
      liveFeed: { event, categories, stations, participants, timingLogs }
    };

    const canSwitchProvider = Boolean(mapCfg.googleMapsApiKey && mapCfg.allowPublicMapSwitch !== false);
    const dark = !warRoom; // 前台即時成績頁為深色主題，戰情室為淺色卡片主題

    hostEl.innerHTML = `
      <div class="${dark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'} border rounded-2xl p-3 sm:p-4 space-y-3 text-xs shadow-sm">
        <!-- 頂部控制列 -->
        <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b ${dark ? 'border-slate-800' : 'border-slate-200'}">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="font-black text-sm ${dark ? 'text-amber-300' : 'text-slate-900'}">${warRoom ? '🗺️ 賽道管制即時戰情地圖' : '🗺️ 賽道即時動態追蹤'}</span>
            <span data-lm-engine-badge class="px-2 py-0.5 rounded-full text-[11px] font-bold ${dark ? 'bg-slate-800 text-sky-300' : 'bg-sky-50 text-sky-800 border border-sky-200'}">載入地圖中…</span>
            <span data-lm-sync-time class="mono text-[11px] ${dark ? 'text-slate-400' : 'text-slate-500'}">更新 ${localState.lastFeedTime}</span>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <button type="button" data-lm-toggle-map class="px-2.5 py-1.5 rounded-lg font-black border ${dark ? 'bg-slate-800 border-slate-700 text-amber-300 hover:bg-slate-700' : 'bg-slate-100 border-slate-300 text-slate-800 hover:bg-slate-200'}">🔼 收合地圖</button>
            <div class="inline-flex rounded-lg p-0.5 ${dark ? 'bg-slate-950 border border-slate-700' : 'bg-slate-100 border border-slate-200'}">
              <button type="button" data-lm-mode="estimated" class="px-2 py-1 rounded-md font-black bg-amber-400 text-slate-950">🏃 推估</button>
              <button type="button" data-lm-mode="exact" class="px-2 py-1 rounded-md font-bold ${dark ? 'text-slate-300' : 'text-slate-600'}">📍 過站</button>
            </div>
            <button type="button" data-lm-toggle-auto class="px-2.5 py-1.5 rounded-lg font-bold ${dark ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-emerald-50 text-emerald-800 border border-emerald-300'}">🟢 自動 (${mapCfg.mapPollSeconds || 30}s)</button>
            <button type="button" data-lm-refresh class="px-2.5 py-1.5 rounded-lg font-black bg-emerald-500 hover:bg-emerald-400 text-slate-950">🔄 刷新</button>
            ${!warRoom ? '<button type="button" data-lm-share class="px-2.5 py-1.5 rounded-lg font-bold bg-sky-600 hover:bg-sky-500 text-white">🔗 分享</button>' : ''}
          </div>
        </div>

        <div data-lm-fallback-banner class="hidden p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/50 text-amber-300 font-bold"></div>

        <!-- 上方：可收合動態賽道地圖區塊 -->
        <div data-lm-map-wrap class="space-y-2">
          <!-- 分組路線切換膠囊列 -->
          ${evCatsSorted.length > 1 ? `
          <div data-lm-cat-pills class="flex flex-wrap items-center gap-1.5 p-2 rounded-xl border ${dark ? 'bg-slate-950/90 border-slate-800' : 'bg-slate-50 border-slate-200'}"></div>` : ''}
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div data-lm-legend class="flex flex-wrap items-center gap-2 text-[11px] ${dark ? 'text-slate-300' : 'text-slate-600'}">
              <span><b style="color:#0284c7;">■</b> 📡 晶片計時站</span>
              <span><b style="color:#475569;">■</b> 📍 輔助標示點</span>
              <span><b style="color:#f59e0b;">●</b> 領先 / 釘選</span>
              <span><b style="color:#0ea5e9;">●</b> 進行中</span>
              <span><b style="color:#10b981;">●</b> 完賽</span>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              <button type="button" data-lm-fit class="px-2 py-1 rounded-lg font-bold border ${dark ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700' : 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'}">🎯 全賽道</button>
              <div class="inline-flex rounded-lg p-0.5 ${dark ? 'bg-slate-950 border border-slate-700' : 'bg-slate-100 border border-slate-200'}">
                <button type="button" data-lm-layer="road" class="px-2 py-0.5 rounded font-bold bg-sky-600 text-white">街道</button>
                <button type="button" data-lm-layer="sat" class="px-2 py-0.5 rounded font-bold ${dark ? 'text-slate-300' : 'text-slate-600'}">衛星</button>
                <button type="button" data-lm-layer="topo" class="px-2 py-0.5 rounded font-bold ${dark ? 'text-slate-300' : 'text-slate-600'}">地形</button>
              </div>
              ${canSwitchProvider ? `
                <div class="inline-flex rounded-lg p-0.5 ${dark ? 'bg-slate-950 border border-slate-700' : 'bg-slate-100 border border-slate-200'}">
                  <button type="button" data-lm-prov="google" class="px-2 py-0.5 rounded font-bold">Google</button>
                  <button type="button" data-lm-prov="osm" class="px-2 py-0.5 rounded font-bold">免費</button>
                </div>` : ''}
            </div>
          </div>

          ${hasCoords ? `
            <div class="relative rounded-2xl overflow-hidden border ${dark ? 'border-slate-700 bg-slate-950' : 'border-slate-300 bg-slate-100'}" style="height: 390px;">
              <div data-lm-canvas class="w-full h-full"></div>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] ${dark ? 'text-slate-400' : 'text-slate-500'}">
              <span>👆 點擊下方任一選手列，地圖將自動聚焦該選手目前推估軌跡位置並彈出資訊卡</span>
              <span data-lm-mode-note>動態推估嚴格鎖定於實質站點區間（未感應下一站前封頂於站前 0.1 km，待實刷或補登後解鎖）</span>
            </div>
          ` : `
            <div data-lm-linear-fallback class="p-4 rounded-2xl border ${dark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'} space-y-3"></div>
          `}
        </div>

        <!-- 焦點資訊條（精簡顯示目前選取選手或站點） -->
        <div data-lm-focus-card class="p-3 rounded-xl border ${dark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'} space-y-2"></div>

        <!-- 下方：選手明細動態清單（保留分組篩選、號碼布、亮黃最新站點、累計里程、均速與親友釘選） -->
        <div class="p-3 rounded-xl border ${dark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'} space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="font-black text-sm ${dark ? 'text-amber-300' : 'text-slate-900'}">🏃 選手明細動態追蹤（點擊定位地圖）</span>
              <span data-lm-count class="px-2 py-0.5 rounded-full mono font-bold ${dark ? 'bg-slate-800 text-amber-300' : 'bg-slate-200 text-slate-800'}">0 人</span>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              <select data-lm-cat class="px-2.5 py-1.5 rounded-lg font-bold border ${dark ? 'bg-slate-900 border-slate-700 text-amber-300' : 'bg-white border-slate-300 text-slate-900'}">
                <option value="all" ${localState.catId === 'all' ? 'selected' : ''}>全部組別</option>
                ${evCatsSorted.map((c) => `<option value="${C.escapeHtml(c.catId)}" ${localState.catId === c.catId ? 'selected' : ''}>${C.escapeHtml(c.name)} (${event.raceType === 'lap_timed' ? `${c.timeLimitHours || 0}H` : `${C.formatDistanceKm(c.distanceKm)}K`})</option>`).join('')}
              </select>
              <select data-lm-status class="px-2.5 py-1.5 rounded-lg font-bold border ${dark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'}">
                <option value="all">全部狀態</option>
                <option value="on_track">🏃 進行中</option>
                <option value="finished">🏁 已完賽</option>
                <option value="dnf">🛑 DNF</option>
                <option value="pinned">⭐ 僅看釘選追蹤</option>
              </select>
              <input data-lm-search type="text" placeholder="🔎 搜尋號碼布 / 姓名…"
                class="w-40 sm:w-52 px-2.5 py-1.5 rounded-lg border ${dark ? 'bg-slate-900 border-slate-700 text-white placeholder:text-slate-500' : 'bg-white border-slate-300 text-slate-900'}" />
            </div>
          </div>

          <div class="overflow-x-auto max-h-[380px]">
            <table class="w-full text-left">
              <thead class="${dark ? 'bg-slate-800 text-slate-300' : 'bg-slate-200 text-slate-700'} sticky top-0 z-10">
                <tr>
                  <th class="p-2 whitespace-nowrap">釘選</th>
                  <th class="p-2 whitespace-nowrap">狀態</th>
                  <th class="p-2 whitespace-nowrap">號碼布</th>
                  <th class="p-2 whitespace-nowrap">姓名 / 組別</th>
                  <th class="p-2">最新過站進度</th>
                  <th class="p-2 whitespace-nowrap text-right">推估里程</th>
                  <th class="p-2 whitespace-nowrap text-right">均速</th>
                  <th class="p-2 whitespace-nowrap text-right">距下站</th>
                </tr>
              </thead>
              <tbody data-lm-list class="divide-y ${dark ? 'divide-slate-800' : 'divide-slate-200'}"></tbody>
            </table>
          </div>
        </div>
      </div>`;

    const q = (sel) => hostEl.querySelector(sel);
    const qAll = (sel) => Array.from(hostEl.querySelectorAll(sel));

    let uMap = null;
    let pollTimer = null;
    let tickTimer = null;
    let destroyed = false;
    let lastRouteSig = '';

    const getModel = () => computeLiveMapModel({
      ...localState.liveFeed,
      mode: localState.mode,
      focusCatId: localState.catId,
      nowMs: Date.now()
    });

    const selectCategoryFilter = (nextCatId) => {
      localState.catId = nextCatId || 'all';
      const sel = q('[data-lm-cat]');
      if (sel && sel.value !== localState.catId) sel.value = localState.catId;
      updateUI(true);
    };

    const renderCatPills = (model) => {
      const bar = q('[data-lm-cat-pills]');
      if (!bar) return;
      const cats = model.categories || evCatsSorted;
      if (cats.length <= 1) { bar.innerHTML = ''; return; }
      const cntByCat = new Map();
      (model.runners || []).forEach((r) => cntByCat.set(r.catId, (cntByCat.get(r.catId) || 0) + 1));
      const allActive = localState.catId === 'all';
      const allCls = allActive
        ? 'bg-amber-400 text-slate-950 border-amber-400 font-black shadow-sm'
        : (dark ? 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800 font-bold' : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100 font-bold');
      const pillsHtml = [
        `<span class="text-[11px] font-black ${dark ? 'text-amber-300' : 'text-slate-700'} mr-0.5">🗺️ 組別路線：</span>`,
        `<button type="button" data-lm-cat-pill="all" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] transition ${allCls}">🌐 全部組別 <span class="mono opacity-80">(${model.runners.length})</span></button>`,
        ...cats.map((c) => {
          const col = model.catColorMap?.[c.catId] || Geo.getCategoryRouteColor(c.catId, cats);
          const isOn = localState.catId === c.catId;
          const hasOwnGpx = Boolean(model.categoryRoutes && model.categoryRoutes[c.catId]);
          const cnt = cntByCat.get(c.catId) || 0;
          const distTag = event.raceType === 'lap_timed' ? `${c.timeLimitHours || 0}H` : `${C.formatDistanceKm(c.distanceKm)}K`;
          const cls = isOn
            ? 'text-white font-black shadow-sm'
            : (dark ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800 font-bold' : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100 font-bold');
          const style = isOn ? `background:${col};border-color:${col};` : '';
          return `<button type="button" data-lm-cat-pill="${C.escapeHtml(c.catId)}" style="${style}" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] transition ${cls}">
            <span style="width:8px;height:8px;border-radius:999px;background:${isOn ? '#ffffff' : col};display:inline-block;flex-shrink:0;"></span>
            <span>${C.escapeHtml(c.name)}</span>
            <span class="mono opacity-85">${distTag}·${cnt}人</span>
            ${hasOwnGpx ? '<span class="text-[10px] opacity-90" title="本組具獨立專屬 GPX 路線">✦</span>' : ''}
          </button>`;
        })
      ].join('');
      bar.innerHTML = pillsHtml;
      bar.querySelectorAll('[data-lm-cat-pill]').forEach((b) => {
        b.onclick = () => selectCategoryFilter(b.dataset.lmCatPill);
      });
    };

    const getFilteredRunners = (model) => {
      const kw = localState.search.trim().toLowerCase();
      return model.runners.filter((r) => {
        if (localState.catId !== 'all' && r.catId !== localState.catId) return false;
        if (localState.statusFilter === 'pinned' && !localState.pinned.has(r.bib)) return false;
        else if (['on_track', 'finished', 'dnf'].includes(localState.statusFilter) && r.status !== localState.statusFilter) return false;
        if (kw && !`${r.bib} ${r.name} ${r.groupName} ${r.catName}`.toLowerCase().includes(kw)) return false;
        return true;
      });
    };

    const renderLinearFallback = (model) => {
      const box = q('[data-lm-linear-fallback]');
      if (!box) return;
      const sts = model.visibleStations || model.stations;
      const focusCat = localState.catId !== 'all' ? (model.categories || []).find((c) => c.catId === localState.catId) : null;
      box.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div class="font-black text-sm ${dark ? 'text-amber-300' : 'text-slate-900'}">📏 尚未佈置賽道 GPX 軌跡（自動切換為站點分布示意軸${focusCat ? `・${C.escapeHtml(focusCat.name)}` : ''}）</div>
            <div class="text-[11px] ${dark ? 'text-slate-400' : 'text-slate-600'} mt-0.5">承辦人於「專區 1 → 晶片管制 → 起跑與站點」匯入 GPX 軌跡並擺放站點後，此處即自動顯示真實 Google / 台灣地圖。</div>
          </div>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
          ${sts.map((st) => `
            <button type="button" data-linear-st="${C.escapeHtml(st.stationCode)}" class="text-left p-2.5 rounded-xl border transition ${dark ? 'bg-slate-900 border-slate-700 hover:border-amber-400' : 'bg-white border-slate-200 hover:border-sky-400'}">
              <div class="flex items-center justify-between">
                <span class="mono font-black ${dark ? 'text-amber-300' : 'text-sky-700'}">${C.escapeHtml(st.stationCode)}</span>
                <span class="mono text-[11px] ${dark ? 'text-slate-400' : 'text-slate-500'}">${st.distanceKm}K</span>
              </div>
              <div class="font-bold truncate mt-0.5">${C.escapeHtml(st.name)}</div>
              <div class="mono text-[11px] mt-1 ${dark ? 'text-emerald-300' : 'text-emerald-700'}">累計通過 ${st.passedCount} 人</div>
            </button>`).join('') || '<div class="col-span-full text-center py-6 text-slate-400">尚無站點資料</div>'}
        </div>`;
      box.querySelectorAll('[data-linear-st]').forEach((b) => {
        b.onclick = () => {
          localState.focusType = 'station';
          localState.focusId = b.dataset.linearSt;
          updateUI(false);
        };
      });
    };

    const renderFocusAndList = (model, filtered) => {
      const card = q('[data-lm-focus-card]');
      const list = q('[data-lm-list]');
      const cntEl = q('[data-lm-count]');
      if (cntEl) cntEl.textContent = `${filtered.length} 人`;

      // 焦點卡片
      if (card) {
        if (localState.focusType === 'station') {
          const stPool = (model.visibleStations && model.visibleStations.length) ? model.visibleStations : model.stations;
          const st = stPool.find((s) => s.stationCode === localState.focusId) || stPool[0];
          if (st) {
            card.innerHTML = `
              <div class="flex items-center justify-between gap-2 pb-1.5 border-b ${dark ? 'border-slate-800' : 'border-slate-200'}">
                <div>
                  <span class="px-2 py-0.5 rounded bg-sky-600 text-white font-black mono">${C.escapeHtml(st.stationCode)}</span>
                  <b class="ml-1.5">${C.escapeHtml(st.name)}</b>
                </div>
                <span class="mono font-bold ${dark ? 'text-amber-300' : 'text-slate-700'}">${st.distanceKm || st.routeKm} km</span>
              </div>
              <div class="grid grid-cols-3 gap-1.5 text-center mono">
                <div class="p-1.5 rounded-lg ${dark ? 'bg-slate-900' : 'bg-white border'}"><div class="text-[10px] opacity-70">累計通過</div><div class="font-black text-emerald-400 text-sm">${st.passedCount}</div></div>
                <div class="p-1.5 rounded-lg ${dark ? 'bg-slate-900' : 'bg-white border'}"><div class="text-[10px] opacity-70">正前往本站</div><div class="font-black text-sky-400 text-sm">${st.headingCount || 0}</div></div>
                <div class="p-1.5 rounded-lg ${dark ? 'bg-slate-900' : 'bg-white border'}"><div class="text-[10px] opacity-70">關門時間</div><div class="font-black text-sm">${C.escapeHtml(st.cutoffTime || '-')}</div></div>
              </div>
              <div class="text-[11px] ${dark ? 'text-slate-300' : 'text-slate-600'}">
                最新過站：${st.recentRunners.slice(0, 5).map((x) => `<span class="inline-block mr-1.5 font-bold">${C.escapeHtml(x.bib)} ${C.escapeHtml(x.name)} (${C.escapeHtml(x.time)})</span>`).join('') || '尚無人通過'}
              </div>`;
          }
        } else {
          const r = model.runners.find((x) => x.bib === localState.focusId) || filtered[0] || model.runners[0];
          if (!r) {
            card.innerHTML = `<div class="text-center py-4 opacity-60">目前尚無正式出賽選手</div>`;
          } else {
            localState.focusId = r.bib;
            const isPinned = localState.pinned.has(r.bib);
            const stText = r.status === 'finished' ? '🏁 已完賽' : (r.status === 'dnf' ? '🛑 DNF' : (r.status === 'on_track' ? '🏃 進行中' : '⏳ 待起跑'));
            card.innerHTML = `
              <div class="flex items-center justify-between gap-2 pb-1.5 border-b ${dark ? 'border-slate-800' : 'border-slate-200'}">
                <div class="min-w-0 truncate">
                  <span class="px-2 py-0.5 rounded ${dark ? 'bg-slate-800 text-amber-300' : 'bg-slate-900 text-amber-300'} mono font-black">${C.escapeHtml(r.bib)}</span>
                  <b class="ml-1.5">${C.escapeHtml(r.name)}</b>
                  <span class="opacity-70 ml-1">${C.escapeHtml(r.catName)}</span>
                </div>
                <button type="button" data-lm-pin="${C.escapeHtml(r.bib)}" class="px-2 py-1 rounded-lg font-bold border ${isPinned ? 'bg-amber-400 text-slate-950 border-amber-500' : (dark ? 'border-slate-700 text-slate-200' : 'border-slate-300 text-slate-700')}">
                  ${isPinned ? '⭐ 追蹤中' : '☆ 釘選'}
                </button>
              </div>
              <div class="flex items-center justify-between text-[11px]">
                <span class="font-bold">${stText}${r.liveOverallRank ? ` · 即時總排 #${r.liveOverallRank}` : ''}</span>
                <span class="mono opacity-80">配速 ${C.escapeHtml(r.paceStr)}/km</span>
              </div>
              <div class="grid grid-cols-2 gap-1.5">
                <div class="p-2 rounded-lg ${dark ? 'bg-slate-900' : 'bg-white border'}">
                  <div class="text-[10px] opacity-70">最後確認過站</div>
                  <div class="font-bold truncate">${C.escapeHtml(r.lastStationCode)} ${C.escapeHtml(r.lastStationName)}</div>
                  <div class="mono opacity-75">${C.escapeHtml(r.lastStationTime || '-')}</div>
                </div>
                <div class="p-2 rounded-lg ${dark ? 'bg-slate-900' : 'bg-white border'}">
                  <div class="text-[10px] opacity-70">${localState.mode === 'estimated' ? '推估目前進度' : '已確認進度'}</div>
                  <div class="mono font-black text-sky-400 text-sm">${r.estKm} km${model.isLap ? ` (${r.lapCount}圈)` : ''}</div>
                  <div class="text-[10px] opacity-80 truncate">${r.waitingNextStation ? `⏳ 尚未感應下一站（${C.escapeHtml(r.nextStationCode || '下站')}）` : (r.etaTimeStr ? `預估完賽 ${C.escapeHtml(r.etaTimeStr)}` : (r.status === 'finished' ? '已衝線完賽' : '-'))}</div>
                </div>
              </div>
              ${warRoom && r.isStalledAlert ? `<div class="p-1.5 rounded-lg bg-rose-100 border border-rose-300 text-rose-800 font-bold text-[11px]">⚠️ 戰情警示：已超過 ${r.stalledMinutes} 分鐘未過下一站，請確認選手安全或是否遺漏感應。</div>` : ''}`;
            const pinBtn = card.querySelector('[data-lm-pin]');
            if (pinBtn) {
              pinBtn.onclick = () => {
                if (localState.pinned.has(r.bib)) localState.pinned.delete(r.bib);
                else localState.pinned.add(r.bib);
                savePinnedSet(event.eventId, localState.pinned);
                updateUI(false);
              };
            }
          }
        }
      }

      const openRunnerPopupOnMap = (target) => {
        if (!uMap || !target || !isFinite(target.lat) || !isFinite(target.lng)) return;
        const remainTxt = target.status === 'finished'
          ? '🏁 已抵達終點完賽'
          : (target.status === 'dnf'
            ? '🛑 已通報棄賽 (DNF)'
            : (target.waitingNextStation
              ? `⏳ 尚未感應下一站（<b>${C.escapeHtml(target.nextStationCode || '下站')} ${C.escapeHtml(target.nextStationName || '')}</b>），停駐於站前 0.1 km`
              : (target.nextStationCode && target.remainToNextKm !== null
                ? `距下一站 <b>${C.escapeHtml(target.nextStationCode)} ${C.escapeHtml(target.nextStationName || '')}</b> 剩 <b>${target.remainToNextKm} km</b>`
                : '持續前進中')));
        const popupHtml = `
          <div style="font-family:sans-serif;font-size:12px;line-height:1.5;color:#0f172a;min-width:190px;">
            <div style="font-weight:900;font-size:13px;border-bottom:1px solid #e2e8f0;padding-bottom:4px;margin-bottom:4px;">
              <span style="background:#0f172a;color:#fbbf24;padding:1px 6px;border-radius:4px;font-family:monospace;">${C.escapeHtml(target.bib)}</span>
              <span style="margin-left:4px;">${C.escapeHtml(target.name)}</span>
            </div>
            <div><b>剛通過：</b>${C.escapeHtml(target.lastStationCode || '起點')} ${C.escapeHtml(target.lastStationName || '')}${target.lastStationTime ? ` (${C.escapeHtml(target.lastStationTime)})` : ''}</div>
            <div><b>推估里程：</b><span style="color:#0284c7;font-weight:900;">${target.estKm} km</span>${model.isLap ? ` (${target.lapCount} 圈)` : ''} ｜ 均速 ${C.escapeHtml(target.paceStr)}/km</div>
            <div style="color:#b45309;font-weight:700;margin-top:2px;">📍 ${remainTxt}</div>
          </div>`;
        uMap.openPopup(target.lat, target.lng, popupHtml);
      };

      // 選手明細表格（上圖下表：完整呈現號碼布徽章、最新站點亮黃框、推估里程、均速、距下站與釘選）
      if (list) {
        const sorted = [...filtered].sort((a, b) => {
          const ap = localState.pinned.has(a.bib) ? 1 : 0;
          const bp = localState.pinned.has(b.bib) ? 1 : 0;
          if (ap !== bp) return bp - ap;
          return b.estKm - a.estKm;
        });
        const stageBadge = {
          finished: { txt: '🏁 完賽', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
          on_track: { txt: '🏃 進行中', cls: 'bg-sky-500/20 text-sky-300 border-sky-500/40' },
          dnf: { txt: '🛑 DNF', cls: 'bg-orange-500/20 text-orange-300 border-orange-500/40' },
          checked_in: { txt: '✅ 已報到', cls: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40' }
        };
        list.innerHTML = sorted.slice(0, 150).map((r) => {
          const isFocus = localState.focusType === 'runner' && localState.focusId === r.bib;
          const isPin = localState.pinned.has(r.bib);
          const sb = stageBadge[r.status] || { txt: '⏳ 待起跑', cls: 'bg-slate-700/60 text-slate-300 border-slate-600' };
          const courseSteps = (r.steps || []).filter((st) => !['REG', 'PAY'].includes(String(st.code || '').toUpperCase()));
          let latestIdx = -1;
          courseSteps.forEach((st, i) => { if (st.state === 'done' || st.state === 'active') latestIdx = i; });
          const stepsHtml = courseSteps.length
            ? courseSteps.map((st, idx) => {
                const isLatest = idx === latestIdx;
                const cls = isLatest
                  ? 'station-latest-highlight-dark'
                  : (st.state === 'done' ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300' : (st.state === 'fail' ? 'bg-rose-500/20 border-rose-500/50 text-rose-300' : 'bg-slate-900 border-slate-700 text-slate-500'));
                return `<span class="inline-block px-1 py-0.5 sm:px-1.5 rounded border text-[9px] sm:text-[10px] leading-tight whitespace-nowrap ${cls}"><b>${C.escapeHtml(st.label)}</b> <span class="mono">${C.escapeHtml(st.detail)}</span></span>`;
              }).join('<span class="text-slate-600 mx-0.5 text-[9px]">→</span>')
            : `<span class="opacity-75">${C.escapeHtml(r.lastStationCode)} ${C.escapeHtml(r.lastStationTime || '')}</span>`;
          const remainStr = r.status === 'finished'
            ? '已完賽'
            : (r.status === 'dnf'
              ? 'DNF'
              : (r.waitingNextStation
                ? `⏳ 尚未感應 ${r.nextStationCode || '下站'}`
                : (r.nextStationCode && r.remainToNextKm !== null ? `${r.remainToNextKm}K → ${r.nextStationCode}` : '-')));
          return `
            <tr data-lm-pick="${C.escapeHtml(r.bib)}" class="tur-track-row-mobile cursor-pointer transition ${isFocus
              ? (dark ? 'bg-amber-500/15' : 'bg-sky-50')
              : (dark ? 'hover:bg-slate-800/60' : 'hover:bg-slate-100')}">
              <td class="p-1.5 sm:p-2 whitespace-nowrap">
                <button type="button" data-lm-row-pin="${C.escapeHtml(r.bib)}" class="px-1.5 py-0.5 rounded border text-[11px] font-black ${isPin ? 'bg-amber-400 text-slate-950 border-amber-500' : (dark ? 'border-slate-700 text-slate-400 hover:text-amber-300' : 'border-slate-300 text-slate-500')}" title="釘選追蹤">${isPin ? '⭐' : '☆'}</button>
              </td>
              <td class="p-1.5 sm:p-2 whitespace-nowrap">
                <span class="px-1.5 py-0.5 rounded-full border text-[10px] font-bold ${sb.cls}">${sb.txt}</span>
              </td>
              <td class="p-1.5 sm:p-2 whitespace-nowrap">
                <span class="px-1.5 sm:px-2 py-0.5 rounded bg-slate-800 border border-amber-400/60 mono font-black text-amber-300 text-[11px] sm:text-xs">${C.escapeHtml(r.bib)}</span>
              </td>
              <td class="p-1.5 sm:p-2 whitespace-nowrap">
                <div class="font-bold text-[11px] sm:text-xs leading-tight ${dark ? 'text-white' : 'text-slate-900'}">${C.escapeHtml(r.name)}${warRoom && r.isStalledAlert ? ' <span title="長時間未過站">⚠️</span>' : ''}</div>
                <div class="text-[9px] sm:text-[10px] ${dark ? 'text-slate-400' : 'text-slate-500'} inline-flex items-center gap-1"><span style="width:6px;height:6px;border-radius:999px;background:${r.catColor || '#0ea5e9'};display:inline-block;"></span>${C.escapeHtml(r.catName)}</div>
              </td>
              <td class="p-1.5 sm:p-2"><div class="tur-track-steps-compact flex flex-wrap items-center gap-0.5">${stepsHtml}</div></td>
              <td class="p-1.5 sm:p-2 whitespace-nowrap text-right mono text-[11px] sm:text-xs">
                <div class="font-black ${dark ? 'text-sky-300' : 'text-sky-700'}">${r.estKm} km</div>
                ${model.isLap ? `<div class="text-[10px] opacity-75">${r.lapCount} 圈</div>` : ''}
              </td>
              <td class="p-1.5 sm:p-2 whitespace-nowrap text-right mono text-[11px] sm:text-xs">${C.escapeHtml(r.paceStr)}</td>
              <td class="p-1.5 sm:p-2 whitespace-nowrap text-right mono text-[10px] sm:text-[11px] ${dark ? 'text-amber-300' : 'text-amber-700'} font-bold">${C.escapeHtml(remainStr)}</td>
            </tr>`;
        }).join('') || '<tr><td colspan="8" class="text-center py-6 opacity-60">無符合篩選條件的選手</td></tr>';

        list.querySelectorAll('[data-lm-row-pin]').forEach((pb) => {
          pb.onclick = (evClick) => {
            evClick.stopPropagation();
            const bib = pb.dataset.lmRowPin;
            if (localState.pinned.has(bib)) localState.pinned.delete(bib);
            else localState.pinned.add(bib);
            savePinnedSet(event.eventId, localState.pinned);
            updateUI(false);
          };
        });
        list.querySelectorAll('[data-lm-pick]').forEach((rowEl) => {
          rowEl.onclick = () => {
            localState.focusType = 'runner';
            localState.focusId = rowEl.dataset.lmPick;
            if (localState.mapCollapsed) {
              localState.mapCollapsed = false;
              q('[data-lm-map-wrap]')?.classList.remove('hidden');
              if (q('[data-lm-toggle-map]')) q('[data-lm-toggle-map]').textContent = '🔼 收合地圖';
              setTimeout(() => { try { if (uMap && uMap.engine === 'osm' && uMap.map) uMap.map.invalidateSize(); } catch (_) {} }, 120);
            }
            const target = model.runners.find((x) => x.bib === rowEl.dataset.lmPick);
            if (uMap && target && isFinite(target.lat) && isFinite(target.lng)) {
              uMap.panTo(target.lat, target.lng, 15);
              openRunnerPopupOnMap(target);
              try { q('[data-lm-map-wrap]')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {}
            }
            updateUI(false);
          };
        });
      }
    };

    const updateUI = (shouldFit = false) => {
      if (destroyed) return;
      const model = getModel();
      const filtered = getFilteredRunners(model);
      renderCatPills(model);
      renderFocusAndList(model, filtered);
      if (!hasCoords) {
        renderLinearFallback(model);
        return;
      }
      if (!uMap || !uMap.map) return;

      const visStations = (model.visibleStations && model.visibleStations.length) ? model.visibleStations : model.stations;
      const activeRoutes = model.activeRoutes || [];
      const routeSig = activeRoutes.map((r) => `${r.key}:${r.color}:${r.points.length}:${r.dashed ? 1 : 0}`).join('|');

      if (routeSig !== lastRouteSig || shouldFit) {
        uMap.setRoutes(activeRoutes);
        lastRouteSig = routeSig;
      }
      if (shouldFit) {
        const fitPts = [];
        activeRoutes.forEach((r) => {
          if (r.points && r.points.length) {
            const step = Math.max(1, Math.floor(r.points.length / 80));
            for (let i = 0; i < r.points.length; i += step) fitPts.push(r.points[i]);
            fitPts.push(r.points[r.points.length - 1]);
          }
        });
        if (fitPts.length >= 2) {
          uMap.fitPoints(fitPts);
        } else {
          const stPts = visStations.filter((s) => isFinite(s.lat) && isFinite(s.lng));
          if (stPts.length) uMap.fitPoints(stPts);
        }
      }

      const stItems = [
        ...visStations.map((s) => ({
          ...s,
          isAux: false,
          kmLabel: `${Number(s.distanceKm || s.routeKm || 0)}K`,
          selected: localState.focusType === 'station' && localState.focusId === s.stationCode
        })),
        ...(model.auxStations || []).map((a) => ({
          ...a,
          isAux: true,
          kmLabel: `${Number(a.routeKm || 0)}K`,
          selected: false
        }))
      ];
      uMap.setStations(stItems, (st) => {
        if (st.isAux) {
          uMap.openPopup(st.lat, st.lng, `<div style="font-size:12px;font-weight:700;color:#0f172a;">📍 ${C.escapeHtml(st.name)}（${st.kmLabel}）<div style="font-size:11px;color:#64748b;">輔助標示點（非 NFC 感應站）</div></div>`);
          return;
        }
        localState.focusType = 'station';
        localState.focusId = st.stationCode;
        updateUI(false);
      });

      const leaderBib = filtered.find((r) => r.status === 'on_track')?.bib || '';
      const runnerItems = filtered.map((r) => ({
        ...r,
        pinned: localState.pinned.has(r.bib),
        isLeader: r.bib === leaderBib,
        selected: localState.focusType === 'runner' && localState.focusId === r.bib
      }));
      uMap.setRunners(runnerItems, (r) => {
        localState.focusType = 'runner';
        localState.focusId = r.bib;
        const remainTxt = r.status === 'finished' ? '🏁 已完賽' : (r.nextStationCode && r.remainToNextKm !== null ? `距 ${C.escapeHtml(r.nextStationCode)} 剩 <b>${r.remainToNextKm} km</b>` : '前進中');
        uMap.openPopup(r.lat, r.lng, `<div style="font-size:12px;color:#0f172a;"><b>${C.escapeHtml(r.bib)} ${C.escapeHtml(r.name)}</b><br/>剛過：${C.escapeHtml(r.lastStationCode)} (${C.escapeHtml(r.lastStationTime || '-')})<br/>推估：<b>${r.estKm} km</b> · ${remainTxt}</div>`);
        updateUI(false);
      });
    };

    const pullFreshFeed = async (manual = false) => {
      if (destroyed) return;
      const gasUrl = App.State.gasUrl;
      if (App.State.syncMode === 'cloud' && gasUrl && navigator.onLine) {
        try {
          const res = await C.gasGet(gasUrl, { action: 'getLiveMapFeed', eventId: event.eventId, ...(manual ? { nocache: '1' } : {}) }, { timeoutMs: 12000 });
          if (res && res.ok && res.event) {
            localState.liveFeed = {
              event: res.event,
              categories: res.categories || [],
              stations: res.stations || [],
              participants: res.participants || [],
              timingLogs: res.timingLogs || []
            };
          } else if (manual && App.syncBidirectional) {
            await App.syncBidirectional(true);
            localState.liveFeed = {
              event: App.State.events.find((e) => e.eventId === event.eventId) || event,
              categories: App.State.categories,
              stations: App.State.stations,
              participants: App.State.participants,
              timingLogs: App.State.timingLogs
            };
          }
        } catch (_) {
          // 舊版 GAS 尚未部署 getLiveMapFeed 時平滑退回 App.State
          if (manual && App.syncBidirectional) {
            try { await App.syncBidirectional(true); } catch (_) {}
          }
          localState.liveFeed = {
            event: App.State.events.find((e) => e.eventId === event.eventId) || event,
            categories: App.State.categories,
            stations: App.State.stations,
            participants: App.State.participants,
            timingLogs: App.State.timingLogs
          };
        }
      } else {
        localState.liveFeed = {
          event: App.State.events.find((e) => e.eventId === event.eventId) || event,
          categories: App.State.categories,
          stations: App.State.stations,
          participants: App.State.participants,
          timingLogs: App.State.timingLogs
        };
      }
      localState.lastFeedTime = C.formatDateTime().slice(11);
      const tEl = q('[data-lm-sync-time]');
      if (tEl) tEl.textContent = `更新 ${localState.lastFeedTime}`;
      updateUI(false);
      if (manual) App.toast(`🗺️ 已更新最新即時地圖感應資料（${localState.lastFeedTime}）`, 'success');
    };

    const bootMapEngine = async (provOverride = null) => {
      if (!hasCoords) {
        const eb = q('[data-lm-engine-badge]');
        if (eb) eb.textContent = '線性站點模式';
        updateUI(false);
        return;
      }
      const canvasEl = q('[data-lm-canvas]');
      if (!canvasEl) return;
      const useProv = provOverride || localState.provider;
      const fbBanner = q('[data-lm-fallback-banner]');
      if (fbBanner) fbBanner.classList.add('hidden');
      if (uMap) uMap.destroy();
      let fallbackTriggered = false;
      uMap = new UnifiedMap(canvasEl, {
        onFallback: (msg, meta) => {
          if (fbBanner) { fbBanner.textContent = `ℹ️ ${msg}`; fbBanner.classList.remove('hidden'); }
          const eb = q('[data-lm-engine-badge]');
          if (eb) eb.textContent = '免費台灣/OSM 圖資（自動備援）';
          if (meta && meta.needReinitOsm && !fallbackTriggered && !destroyed && hostEl.isConnected) {
            fallbackTriggered = true;
            localState.provider = 'osm';
            setTimeout(() => {
              if (!destroyed && hostEl.isConnected) {
                initMap('osm').then(() => {
                  if (fbBanner) { fbBanner.textContent = `ℹ️ ${msg}`; fbBanner.classList.remove('hidden'); }
                }).catch(() => {});
              }
            }, 80);
          }
        }
      });
      const initCenter = routeCheck?.center || [25.0726, 121.5335];
      try {
        const actual = await uMap.init(useProv, mapCfg.googleMapsApiKey || '', initCenter, 13);
        if (destroyed || !hostEl.isConnected) {
          try { uMap.destroy(); } catch (_) {}
          return;
        }
        const eb = q('[data-lm-engine-badge]');
        if (eb) eb.textContent = actual === 'google' ? 'Google 地圖引擎' : '免費台灣/OSM 圖資';
        qAll('[data-lm-prov]').forEach((b) => {
          const active = b.dataset.lmProv === actual;
          b.className = `px-2 py-1 rounded font-bold ${active ? 'bg-amber-400 text-slate-950' : (dark ? 'text-slate-300' : 'text-slate-600')}`;
        });
        uMap.setLayerStyle(localState.layerStyle);
        updateUI(true);
      } catch (err) {
        const eb = q('[data-lm-engine-badge]');
        if (eb) eb.textContent = '地圖載入失敗';
        if (fbBanner) { fbBanner.textContent = `⚠️ ${err.message}`; fbBanner.classList.remove('hidden'); }
      }
    };

    // 綁定控制項
    qAll('[data-lm-mode]').forEach((b) => {
      b.onclick = () => {
        localState.mode = b.dataset.lmMode;
        qAll('[data-lm-mode]').forEach((x) => {
          const on = x.dataset.lmMode === localState.mode;
          x.className = `px-2.5 py-1 rounded-md font-black ${on ? 'bg-amber-400 text-slate-950' : (dark ? 'text-slate-300' : 'text-slate-600')}`;
        });
        const note = q('[data-lm-mode-note]');
        if (note) {
          note.textContent = localState.mode === 'estimated'
            ? '動態推估嚴格鎖定於實質站點區間（未感應下一站前封頂於站前 0.1 km，待實刷或補登後解鎖）'
            : '精準過站模式：僅依各管制站點實際刷卡確認人數呈現';
        }
        updateUI(false);
      };
    });

    qAll('[data-lm-layer]').forEach((b) => {
      b.onclick = () => {
        localState.layerStyle = b.dataset.lmLayer;
        qAll('[data-lm-layer]').forEach((x) => {
          x.className = `px-2 py-1 rounded font-bold ${x.dataset.lmLayer === localState.layerStyle ? 'bg-sky-600 text-white' : (dark ? 'text-slate-300' : 'text-slate-600')}`;
        });
        if (uMap) uMap.setLayerStyle(localState.layerStyle);
      };
    });

    qAll('[data-lm-prov]').forEach((b) => {
      b.onclick = () => {
        localState.provider = b.dataset.lmProv;
        bootMapEngine(localState.provider);
      };
    });

    if (q('[data-lm-toggle-map]')) {
      q('[data-lm-toggle-map]').onclick = () => {
        localState.mapCollapsed = !localState.mapCollapsed;
        q('[data-lm-map-wrap]')?.classList.toggle('hidden', localState.mapCollapsed);
        q('[data-lm-toggle-map]').textContent = localState.mapCollapsed ? '🔽 展開地圖' : '🔼 收合地圖';
        if (!localState.mapCollapsed && uMap && uMap.engine === 'osm' && uMap.map) {
          setTimeout(() => { try { uMap.map.invalidateSize(); } catch (_) {} }, 120);
        }
      };
    }

    if (q('[data-lm-cat]')) q('[data-lm-cat]').onchange = (e) => selectCategoryFilter(e.target.value);
    if (q('[data-lm-status]')) q('[data-lm-status]').onchange = (e) => { localState.statusFilter = e.target.value; updateUI(false); };
    if (q('[data-lm-search]')) {
      const searchEl = q('[data-lm-search]');
      if (typeof C.bindFastInput === 'function') {
        C.bindFastInput(searchEl, () => { localState.search = searchEl.value; updateUI(false); }, 150);
      } else {
        searchEl.oninput = (e) => { localState.search = e.target.value; updateUI(false); };
      }
    }
    if (q('[data-lm-fit]')) q('[data-lm-fit]').onclick = () => updateUI(true);
    if (q('[data-lm-refresh]')) q('[data-lm-refresh]').onclick = () => pullFreshFeed(true);

    if (q('[data-lm-share]')) {
      q('[data-lm-share]').onclick = async () => {
        const base = App.getPublicSiteUrl ? App.getPublicSiteUrl().replace(/#.*$/, '') : `${location.origin}${location.pathname}`;
        const shareUrl = `${base}#scores/live/map/${encodeURIComponent(event.eventId)}`;
        try {
          await navigator.clipboard.writeText(shareUrl);
          App.toast('🔗 已複製公開即時地圖分享網址！', 'success');
        } catch (_) {
          prompt('請複製以下公開即時地圖分享網址：', shareUrl);
        }
      };
    }

    const pollSec = Math.max(15, Math.min(180, Number(mapCfg.mapPollSeconds || 30)));
    if (q('[data-lm-toggle-auto]')) {
      q('[data-lm-toggle-auto]').onclick = () => {
        localState.autoRefresh = !localState.autoRefresh;
        const btn = q('[data-lm-toggle-auto]');
        btn.textContent = localState.autoRefresh ? `🟢 自動刷新 (${pollSec}s)` : '⏸ 已暫停自動刷新';
      };
    }

    const cleanup = registerActiveCleanup(hostEl, () => {
      destroyed = true;
      if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
      if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
      if (uMap) { uMap.destroy(); uMap = null; }
    });

    // 背景錯峰輪詢（分頁隱藏或容器卸載時自動停止回收）＋ 本機每 2.5 秒平滑更新推估位置
    const jitterMs = Math.floor(Math.random() * 4000);
    pollTimer = setInterval(() => {
      if (destroyed || !hostEl.isConnected) { cleanup(); return; }
      if (localState.autoRefresh && document.visibilityState === 'visible') {
        pullFreshFeed(false);
      }
    }, pollSec * 1000 + jitterMs);

    tickTimer = setInterval(() => {
      if (destroyed || !hostEl.isConnected) { cleanup(); return; }
      if (localState.mode === 'estimated' && document.visibilityState === 'visible') {
        updateUI(false);
      }
    }, 2500);

    bootMapEngine();
  }

  /* ==========================================================================
   * 6. 後台承辦人「賽道軌跡與站點地圖佈置器」 (mountAdminRouteEditor)
   * ========================================================================== */
  function mountAdminRouteEditor(App, ev, hostEl, onSaved) {
    if (!hostEl || !ev) return;
    const prev = _activeInstances.get(hostEl);
    if (prev && prev.cleanup) prev.cleanup();

    const mapCfg = App.getMapSettings ? App.getMapSettings() : { enableLiveMap: true, mapProvider: 'auto', googleMapsApiKey: '' };
    const existingRoute = Geo.parseEventRouteConfig(ev);
    const evCats = (App.State.categories || [])
      .filter((c) => c.eventId === ev.eventId)
      .sort((a, b) => ev.raceType === 'lap_timed'
        ? (Number(b.timeLimitHours || 0) - Number(a.timeLimitHours || 0) || Number(b.distanceKm || 0) - Number(a.distanceKm || 0))
        : (Number(b.distanceKm || 0) - Number(a.distanceKm || 0) || Number(b.timeLimitHours || 0) - Number(a.timeLimitHours || 0)));

    const initCatRoutes = {};
    if (existingRoute && existingRoute.categoryRoutes) {
      Object.entries(existingRoute.categoryRoutes).forEach(([cid, cr]) => {
        if (cr && Array.isArray(cr.points) && cr.points.length >= 2) {
          initCatRoutes[cid] = {
            points: cr.points.map((p) => ({ lat: p.lat, lng: p.lng })),
            meta: {
              name: cr.name || '分組專屬軌跡',
              source: cr.source || 'gpx',
              color: cr.color || Geo.getCategoryRouteColor(cid, evCats)
            }
          };
        }
      });
    }

    const ed = {
      targetId: '__MASTER__', // '__MASTER__' | catId
      masterPoints: (existingRoute && existingRoute.hasMasterRoute) ? existingRoute.points.map((p) => ({ lat: p.lat, lng: p.lng })) : [],
      masterMeta: (existingRoute && existingRoute.hasMasterRoute)
        ? { name: existingRoute.name || `${ev.nameZh} 主賽道`, source: existingRoute.source || 'gpx', color: existingRoute.color || '#0284c7' }
        : { name: `${ev.nameZh} 主賽道`, source: 'manual', color: '#0284c7' },
      catRoutes: initCatRoutes,
      auxMarkers: existingRoute && Array.isArray(existingRoute.auxMarkers) ? existingRoute.auxMarkers.map((m) => ({ ...m })) : [],
      drawMode: false,
      selectedStationId: '',
      syncOfficialKm: true,
      dirty: false
    };

    const isEditingMaster = () => ed.targetId === '__MASTER__';
    const getActiveCatObj = () => isEditingMaster() ? null : (evCats.find((c) => c.catId === ed.targetId) || null);
    const getActivePoints = () => isEditingMaster() ? ed.masterPoints : (ed.catRoutes[ed.targetId]?.points || []);
    const getActiveMeta = () => {
      if (isEditingMaster()) return ed.masterMeta;
      const c = getActiveCatObj();
      return ed.catRoutes[ed.targetId]?.meta || {
        name: `${c?.name || '分組'} 專屬路線`,
        source: 'manual',
        color: Geo.getCategoryRouteColor(ed.targetId, evCats)
      };
    };
    const setActiveDraft = (pts, metaPatch = null) => {
      if (isEditingMaster()) {
        ed.masterPoints = pts;
        if (metaPatch) ed.masterMeta = { ...ed.masterMeta, ...metaPatch };
      } else {
        const curMeta = getActiveMeta();
        ed.catRoutes[ed.targetId] = {
          points: pts,
          meta: metaPatch ? { ...curMeta, ...metaPatch } : curMeta
        };
      }
    };

    const getEvStations = () => App.State.stations
      .filter((s) => s.eventId === ev.eventId && String(s.stationCode).toUpperCase() !== 'CHECKIN')
      .sort((a, b) => Number(a.orderIndex) - Number(b.orderIndex));

    const stsInit = getEvStations();
    if (stsInit.length) ed.selectedStationId = stsInit[0].stationId;

    hostEl.innerHTML = `
      <div class="bg-white border-2 border-sky-200 rounded-2xl p-4 space-y-3 text-xs shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5">
          <div>
            <h3 class="font-black text-sm text-slate-900">🗺️ 動態賽道軌跡與站點里程標示（支援全場共用 ＋ 各組獨立 GPX）</h3>
            <p class="text-[11px] text-slate-500 mt-0.5">① 先匯入共用主軌跡（或切換下方「編輯對象」替不同里程組別上傳專屬 GPX/KML 與代表色） → ② 修改站點里程即時移動圖釘 → ③ 點擊儲存即可於公開地圖分組分色顯示。</p>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <label class="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-black cursor-pointer shadow">
              📥 匯入 GPX / KML
              <input data-am-file type="file" accept=".gpx,.kml,.json,.geojson" class="hidden" />
            </label>
            <button type="button" data-am-draw class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border font-bold text-slate-800">✏️ 手動點畫</button>
            <button type="button" data-am-demo class="px-2.5 py-1.5 rounded-lg bg-violet-50 hover:bg-violet-100 border border-violet-300 text-violet-900 font-bold">🎯 台灣示範軌跡</button>
            <button type="button" data-am-auto-place class="px-2.5 py-1.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 text-emerald-900 font-black">⚡ 全站自動貼合</button>
            <button type="button" data-am-clear-route class="px-2 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold">清除</button>
          </div>
        </div>

        ${evCats.length > 0 ? `
        <div class="p-2.5 rounded-xl bg-sky-50/80 border border-sky-200 flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-black text-sky-950">🎯 軌跡編輯對象：</span>
            <select data-am-route-target class="px-2.5 py-1.5 rounded-lg border border-sky-300 bg-white font-black text-slate-900"></select>
            <label class="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white border border-slate-300 cursor-pointer">
              <span class="font-bold text-slate-700">路線色</span>
              <input data-am-color type="color" value="${C.escapeHtml(ed.masterMeta.color || '#0284c7')}" class="w-6 h-5 border-0 p-0 bg-transparent cursor-pointer" />
            </label>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <span data-am-target-note class="text-[11px] font-bold text-sky-900"></span>
            <button type="button" data-am-revert-cat class="hidden px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 font-bold">↩️ 改回沿用主軌跡</button>
          </div>
        </div>` : ''}

        <div data-am-draw-bar class="hidden p-2.5 rounded-xl bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-2">
          <span class="font-bold text-amber-950">✏️ 手動繪製路線中：請依序在地圖上點擊起點 → 轉折點 → 終點</span>
          <div class="flex items-center gap-1.5">
            <button type="button" data-am-undo class="px-2.5 py-1 rounded bg-white border font-bold">↩️ 復原上一點</button>
            <button type="button" data-am-draw-done class="px-3 py-1 rounded bg-amber-500 text-slate-950 font-black">✅ 完成繪製</button>
          </div>
        </div>

        <!-- 上方：即時預覽地圖 -->
        <div class="space-y-1.5">
          <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span data-am-hint class="font-bold text-sky-800">📡 修改下方任一站點之「里程數 (km)」或「顯示名稱」，上方地圖圖釘與標籤即刻自動移動更新！</span>
            <span data-am-stats class="mono text-slate-500">尚未載入軌跡</span>
          </div>
          <div class="relative rounded-xl overflow-hidden border border-slate-300 bg-slate-100" style="height: 360px;">
            <div data-am-canvas class="w-full h-full"></div>
          </div>
        </div>

        <!-- 下方：表格式快速編輯「站點里程清單」（含晶片管制站 ＋ 輔助標示點） -->
        <div class="p-3 rounded-xl bg-slate-50 border space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="font-black text-slate-900 text-xs sm:text-sm">📍 站點里程清單（即時插值定位）</span>
            <label class="flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
              <input data-am-sync-km type="checkbox" checked class="rounded" />
              <span>點擊地圖吸附時同步更新里程</span>
            </label>
          </div>

          <!-- 一鍵新增輔助標示點列（折返點、補給站，僅存路線 JSON，不寫入 NFC 站點） -->
          <div class="p-2.5 rounded-lg bg-white border border-slate-200 flex flex-wrap items-center gap-2">
            <span class="font-black text-slate-700 shrink-0">➕ 新增地圖標示點：</span>
            <input data-am-new-aux-km type="number" step="0.1" min="0" placeholder="里程 (km) 如 21.5" class="w-32 px-2.5 py-1.5 border rounded-lg mono font-bold bg-slate-50" />
            <input data-am-new-aux-name type="text" placeholder="標示名稱（如：第一折返點、大補給站）" class="flex-1 min-w-[180px] px-2.5 py-1.5 border rounded-lg bg-slate-50" />
            <button type="button" data-am-add-aux class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-black shrink-0">+ 加入標示點</button>
          </div>

          <div class="overflow-x-auto max-h-[280px]">
            <table class="w-full text-left">
              <thead class="bg-slate-200/80 text-slate-700 sticky top-0">
                <tr>
                  <th class="p-2 whitespace-nowrap">類型</th>
                  <th class="p-2 whitespace-nowrap">代碼</th>
                  <th class="p-2 whitespace-nowrap">里程數 (km)</th>
                  <th class="p-2">地圖顯示名稱</th>
                  <th class="p-2 whitespace-nowrap">關門 / 操作</th>
                </tr>
              </thead>
              <tbody data-am-st-list class="divide-y bg-white"></tbody>
            </table>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2">
          <div data-am-dirty-banner class="hidden px-3 py-1.5 rounded-xl bg-amber-100 border-2 border-amber-400 text-amber-950 font-black text-xs">⚠️ 有未儲存的路線變更（調整僅於本機即時預覽，請按右側按鈕一次批次上傳）</div>
          <div class="flex flex-wrap items-center justify-end gap-2 ml-auto">
            <button type="button" data-am-copy-link class="py-2 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-black">🔗 公開地圖網址</button>
            <button type="button" data-am-save class="py-2 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black shadow">💾 儲存路線與標示設定</button>
          </div>
        </div>
      </div>`;

    const q = (sel) => hostEl.querySelector(sel);
    let uMap = null;
    let destroyed = false;

    const refreshTargetControls = () => {
      const sel = q('[data-am-route-target]');
      const colInp = q('[data-am-color]');
      const noteEl = q('[data-am-target-note]');
      const revBtn = q('[data-am-revert-cat]');
      if (sel) {
        const masterLabel = `🌐 全場共用主軌跡${ed.masterPoints.length >= 2 ? `（${Geo.hydratePoints(ed.masterPoints).totalKm} km）` : '（尚未匯入）'}`;
        sel.innerHTML = [
          `<option value="__MASTER__" ${isEditingMaster() ? 'selected' : ''}>${C.escapeHtml(masterLabel)}</option>`,
          ...evCats.map((c) => {
            const cr = ed.catRoutes[c.catId];
            const hasOwn = Boolean(cr && cr.points && cr.points.length >= 2);
            const kmTag = hasOwn ? `✅ 專屬軌跡 ${Geo.hydratePoints(cr.points).totalKm} km` : '沿用主軌跡';
            return `<option value="${C.escapeHtml(c.catId)}" ${ed.targetId === c.catId ? 'selected' : ''}>🎯 ${C.escapeHtml(c.name)} (${ev.raceType === 'lap_timed' ? `${c.timeLimitHours || 0}H` : `${C.formatDistanceKm(c.distanceKm)}K`}) — ${kmTag}</option>`;
          })
        ].join('');
      }
      const meta = getActiveMeta();
      if (colInp) colInp.value = meta.color || '#0284c7';
      const hasOwnCat = !isEditingMaster() && getActivePoints().length >= 2;
      if (revBtn) revBtn.classList.toggle('hidden', !hasOwnCat);
      if (noteEl) {
        if (isEditingMaster()) {
          const customCnt = Object.values(ed.catRoutes).filter((x) => x && x.points && x.points.length >= 2).length;
          noteEl.textContent = customCnt > 0 ? `目前已有 ${customCnt} 組設定獨立 GPX（地圖以淡虛線參考顯示）` : '未單獨上傳 GPX 之組別皆共用此主軌跡';
        } else if (hasOwnCat) {
          noteEl.textContent = '✅ 本組已啟用獨立專屬軌跡（公開地圖將以指定色線呈現）';
        } else {
          noteEl.textContent = '目前沿用主軌跡（可直接點上方「📥 匯入 GPX / KML」為本組獨立上傳）';
        }
      }
    };

    const autoPlaceStationsByKm = (silent = false) => {
      const refPts = getActivePoints().length >= 2 ? getActivePoints() : ed.masterPoints;
      if (refPts.length < 2) {
        if (!silent) App.toast('請先匯入 GPX / KML 軌跡或載入示範軌跡', 'warn');
        return;
      }
      const hydrated = Geo.hydratePoints(refPts);
      const allSts = getEvStations();
      const activeCat = getActiveCatObj();
      const sts = (activeCat && ev.raceType !== 'lap_timed' && C.getCategoryStationRoute)
        ? C.getCategoryStationRoute(activeCat, allSts, { includeCheckin: false })
        : allSts;
      if (!sts.length) return;
      const maxStKm = Math.max(sts.reduce((m, s) => Math.max(m, Number(s.distanceKm || 0)), 0), hydrated.totalKm, 1);
      sts.forEach((st, idx) => {
        let targetKm = 0;
        if (ev.raceType === 'lap_timed') {
          targetKm = String(st.stationCode).toUpperCase() === 'LAP' ? 0 : (hydrated.totalKm * (idx / Math.max(1, sts.length)));
        } else if (String(st.stationCode).toUpperCase() === 'FINISH') {
          targetKm = hydrated.totalKm;
        } else if (Number(st.routeKm) > 0) {
          targetKm = Math.min(hydrated.totalKm, Number(st.routeKm));
        } else {
          targetKm = Math.min(hydrated.totalKm, (Number(st.distanceKm || 0) / maxStKm) * hydrated.totalKm);
        }
        const pt = Geo.pointAtKm(hydrated.points, targetKm);
        if (pt) {
          st.lat = pt.lat;
          st.lng = pt.lng;
          st.routeKm = Number(pt.km.toFixed(2));
        }
      });
      ed.dirty = true;
      renderStationList();
      redrawMap(true);
      if (!silent) App.toast(`⚡ 已透過里程插值自動貼合 ${sts.length} 個管制站！記得點「💾 儲存」`, 'success');
    };

    const renderStationList = () => {
      const sts = getEvStations();
      const tbody = q('[data-am-st-list]');
      if (!tbody) return;
      if (!sts.length && !ed.auxMarkers.length) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center py-6 text-slate-400">尚無站點資料，請先新增站點或加入輔助標示點。</td></tr>';
        return;
      }
      if (sts.length && (!ed.selectedStationId || !sts.some((s) => s.stationId === ed.selectedStationId))) {
        ed.selectedStationId = sts[0].stationId;
      }
      const nfcRows = sts.map((s) => {
        const isSel = s.stationId === ed.selectedStationId;
        const curKm = s.routeKm !== '' && s.routeKm !== undefined && s.routeKm !== null ? Number(s.routeKm) : Number(s.distanceKm || 0);
        return `
          <tr data-am-pick-st="${C.escapeHtml(s.stationId)}" class="cursor-pointer ${isSel ? 'bg-amber-50/80' : 'hover:bg-slate-50'}">
            <td class="p-2 whitespace-nowrap"><span class="px-2 py-0.5 rounded-full bg-sky-100 text-sky-900 border border-sky-300 font-black text-[10px]">📡 晶片管制站</span></td>
            <td class="p-2 whitespace-nowrap"><span class="px-1.5 py-0.5 rounded bg-slate-900 text-amber-300 mono font-black text-[10px]">${C.escapeHtml(s.stationCode)}</span></td>
            <td class="p-2 whitespace-nowrap">
              <input type="number" step="0.1" min="0" data-am-st-km="${C.escapeHtml(s.stationId)}" value="${isFinite(curKm) ? curKm : 0}" onclick="event.stopPropagation()" class="w-20 px-2 py-1 border border-sky-300 rounded-lg bg-white mono font-black text-xs" />
            </td>
            <td class="p-2">
              <input type="text" data-am-st-name="${C.escapeHtml(s.stationId)}" value="${C.escapeHtml(s.name || '')}" onclick="event.stopPropagation()" class="w-full min-w-[130px] px-2 py-1 border rounded-lg bg-white font-bold text-xs" />
            </td>
            <td class="p-2 whitespace-nowrap">
              <input type="text" data-am-cutoff="${C.escapeHtml(s.stationId)}" value="${C.escapeHtml(s.cutoffTime || '')}" placeholder="關門 HH:mm" onclick="event.stopPropagation()" class="w-24 px-2 py-1 border rounded-lg bg-white mono text-[11px]" />
            </td>
          </tr>`;
      }).join('');

      const auxRows = ed.auxMarkers.map((am, idx) => `
        <tr class="hover:bg-slate-50">
          <td class="p-2 whitespace-nowrap"><span class="px-2 py-0.5 rounded-full bg-slate-200 text-slate-800 border border-slate-300 font-black text-[10px]">📍 輔助標示點</span></td>
          <td class="p-2 whitespace-nowrap"><span class="mono text-slate-500 text-[10px]">#${idx + 1}</span></td>
          <td class="p-2 whitespace-nowrap">
            <input type="number" step="0.1" min="0" data-am-aux-km="${idx}" value="${Number(am.km || 0)}" class="w-20 px-2 py-1 border border-slate-300 rounded-lg bg-white mono font-black text-xs" />
          </td>
          <td class="p-2">
            <input type="text" data-am-aux-name="${idx}" value="${C.escapeHtml(am.name || '')}" class="w-full min-w-[130px] px-2 py-1 border rounded-lg bg-white font-bold text-xs" />
          </td>
          <td class="p-2 whitespace-nowrap">
            <button type="button" data-am-del-aux="${idx}" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-[11px]">✕ 刪除</button>
          </td>
        </tr>`).join('');

      tbody.innerHTML = nfcRows + auxRows;

      tbody.querySelectorAll('[data-am-pick-st]').forEach((el) => {
        el.onclick = () => {
          ed.selectedStationId = el.dataset.amPickSt;
          ed.drawMode = false;
          q('[data-am-draw-bar]')?.classList.add('hidden');
          redrawMap(false);
          renderStationList();
        };
      });

      // 250ms 防抖本機即時預覽：輸入過程絕不觸發雲端上傳，僅更新預覽地圖與未儲存警示
      let previewTimer = null;
      const scheduleLocalPreview = () => {
        ed.dirty = true;
        const dirtyBanner = q('[data-am-dirty-banner]');
        if (dirtyBanner) dirtyBanner.classList.remove('hidden');
        if (previewTimer) clearTimeout(previewTimer);
        previewTimer = setTimeout(() => {
          previewTimer = null;
          redrawMap(false);
        }, 250);
      };

      // 即時修改晶片站里程 → 250ms 防抖依 getPointByKm 移動地圖圖釘與標籤（純本機預覽）
      tbody.querySelectorAll('[data-am-st-km]').forEach((inp) => {
        const applyKm = () => {
          const stObj = App.State.stations.find((x) => x.stationId === inp.dataset.amStKm);
          if (!stObj) return;
          const nextKm = Math.max(0, Number(inp.value || 0));
          stObj.routeKm = Number(nextKm.toFixed(2));
          if (ev.raceType !== 'lap_timed') stObj.distanceKm = Number(nextKm.toFixed(2));
          const refPts = getActivePoints().length >= 2 ? getActivePoints() : ed.masterPoints;
          if (refPts.length >= 2) {
            const hydrated = Geo.hydratePoints(refPts);
            const pt = Geo.pointAtKm(hydrated.points, nextKm);
            if (pt) { stObj.lat = pt.lat; stObj.lng = pt.lng; }
          }
          scheduleLocalPreview();
        };
        inp.oninput = applyKm;
        inp.onchange = applyKm;
      });

      // 即時修改晶片站顯示名稱 → 250ms 防抖更新地圖標籤
      tbody.querySelectorAll('[data-am-st-name]').forEach((inp) => {
        inp.oninput = () => {
          const stObj = App.State.stations.find((x) => x.stationId === inp.dataset.amStName);
          if (stObj) { stObj.name = inp.value; scheduleLocalPreview(); }
        };
      });

      tbody.querySelectorAll('[data-am-cutoff]').forEach((inp) => {
        inp.onchange = () => {
          const stObj = App.State.stations.find((x) => x.stationId === inp.dataset.amCutoff);
          if (stObj) { stObj.cutoffTime = inp.value.trim(); scheduleLocalPreview(); }
        };
      });

      // 即時修改輔助標示點里程與名稱（250ms 防抖）
      tbody.querySelectorAll('[data-am-aux-km]').forEach((inp) => {
        const applyAuxKm = () => {
          const i = Number(inp.dataset.amAuxKm);
          if (!ed.auxMarkers[i]) return;
          ed.auxMarkers[i].km = Math.max(0, Number(inp.value || 0));
          scheduleLocalPreview();
        };
        inp.oninput = applyAuxKm;
        inp.onchange = applyAuxKm;
      });
      tbody.querySelectorAll('[data-am-aux-name]').forEach((inp) => {
        inp.oninput = () => {
          const i = Number(inp.dataset.amAuxName);
          if (!ed.auxMarkers[i]) return;
          ed.auxMarkers[i].name = inp.value;
          scheduleLocalPreview();
        };
      });
      tbody.querySelectorAll('[data-am-del-aux]').forEach((btn) => {
        btn.onclick = () => {
          const i = Number(btn.dataset.amDelAux);
          ed.auxMarkers.splice(i, 1);
          ed.dirty = true;
          const dirtyBanner = q('[data-am-dirty-banner]');
          if (dirtyBanner) dirtyBanner.classList.remove('hidden');
          renderStationList();
          redrawMap(false);
        };
      });
    };

    const redrawMap = (shouldFit = false) => {
      refreshTargetControls();
      const dirtyBanner = q('[data-am-dirty-banner]');
      if (dirtyBanner) dirtyBanner.classList.toggle('hidden', !ed.dirty);
      if (!uMap || !uMap.map || destroyed) return;
      const activePts = getActivePoints();
      const activeMeta = getActiveMeta();
      const hydratedActive = Geo.hydratePoints(activePts);
      const hydratedMaster = Geo.hydratePoints(ed.masterPoints);
      const statsEl = q('[data-am-stats]');
      if (statsEl) {
        const customCnt = Object.values(ed.catRoutes).filter((x) => x && x.points && x.points.length >= 2).length;
        if (hydratedActive.points.length >= 2) {
          const rawCntMeta = Number(activeMeta?.rawPointCount || 0);
          const ratioTxt = rawCntMeta > hydratedActive.points.length ? `（原始 ${rawCntMeta.toLocaleString()} 點 → 精簡為 ${hydratedActive.points.length.toLocaleString()} 點）` : `（${hydratedActive.points.length} 點）`;
          statsEl.textContent = `${isEditingMaster() ? '主軌跡' : (getActiveCatObj()?.name || '分組')} ${hydratedActive.totalKm} km ${ratioTxt}｜ 分組獨立線 ${customCnt} 條 ｜ 輔助標示 ${ed.auxMarkers.length} 點`;
        } else if (!isEditingMaster() && hydratedMaster.points.length >= 2) {
          statsEl.textContent = `沿用主軌跡（${hydratedMaster.totalKm} km）｜ 尚未上傳本組專屬 GPX`;
        } else {
          statsEl.textContent = '尚未載入賽道軌跡';
        }
      }

      const routesToDraw = [];
      if (isEditingMaster()) {
        // 先繪製已設定的分組專屬線作為淡色虛線參考，再繪製主軌跡於上層
        Object.entries(ed.catRoutes).forEach(([cid, cr]) => {
          if (!cr || !cr.points || cr.points.length < 2) return;
          const h = Geo.hydratePoints(cr.points);
          routesToDraw.push({
            points: h.points,
            color: cr.meta?.color || Geo.getCategoryRouteColor(cid, evCats),
            dashed: true,
            dimmed: true,
            showMileTicks: false
          });
        });
        if (hydratedMaster.points.length >= 2) {
          routesToDraw.push({
            points: hydratedMaster.points,
            color: ed.masterMeta.color || '#0284c7',
            dashed: ev.raceType === 'lap_timed',
            showMileTicks: true
          });
        }
      } else {
        // 編輯單一組別：若主軌跡存在，先以淡虛線作為參考；再繪製本組專屬軌跡
        if (hydratedMaster.points.length >= 2) {
          routesToDraw.push({
            points: hydratedMaster.points,
            color: ed.masterMeta.color || '#64748b',
            dashed: true,
            dimmed: hydratedActive.points.length >= 2,
            showMileTicks: hydratedActive.points.length < 2
          });
        }
        if (hydratedActive.points.length >= 2) {
          routesToDraw.push({
            points: hydratedActive.points,
            color: activeMeta.color || Geo.getCategoryRouteColor(ed.targetId, evCats),
            dashed: ev.raceType === 'lap_timed',
            showMileTicks: true
          });
        }
      }

      uMap.setRoutes(routesToDraw);
      const fitSource = hydratedActive.points.length >= 2 ? hydratedActive.points : hydratedMaster.points;
      if (shouldFit && fitSource.length >= 2) uMap.fitPoints(fitSource);

      const allSts = getEvStations();
      const activeCat = getActiveCatObj();
      const visibleSts = (activeCat && ev.raceType !== 'lap_timed' && C.getCategoryStationRoute)
        ? C.getCategoryStationRoute(activeCat, allSts, { includeCheckin: false })
        : allSts;
      const nfcItems = visibleSts
        .filter((s) => s.lat !== '' && s.lat !== undefined && isFinite(Number(s.lat)) && Number(s.lat) !== 0)
        .map((s) => ({
          ...s,
          isAux: false,
          lat: Number(s.lat),
          lng: Number(s.lng),
          kmLabel: `${Number(s.routeKm ?? s.distanceKm ?? 0)}K`,
          selected: s.stationId === ed.selectedStationId
        }));
      const auxBasePts = fitSource;
      const auxItems = (auxBasePts.length >= 2 ? ed.auxMarkers : []).map((am, idx) => {
        const pt = Geo.pointAtKm(auxBasePts, Number(am.km || 0));
        return pt ? {
          stationId: am.id || `AUX-${idx + 1}`,
          stationCode: 'AUX',
          name: am.name || '輔助標示點',
          isAux: true,
          lat: pt.lat,
          lng: pt.lng,
          routeKm: Number(am.km || 0),
          kmLabel: `${Number(am.km || 0)}K`,
          selected: false
        } : null;
      }).filter(Boolean);

      uMap.setStations([...nfcItems, ...auxItems], (st) => {
        if (st.isAux) return;
        ed.selectedStationId = st.stationId;
        renderStationList();
        redrawMap(false);
      });
    };

    if (q('[data-am-route-target]')) {
      q('[data-am-route-target]').onchange = (e) => {
        ed.targetId = e.target.value || '__MASTER__';
        ed.drawMode = false;
        q('[data-am-draw-bar]')?.classList.add('hidden');
        redrawMap(true);
      };
    }
    if (q('[data-am-color]')) {
      q('[data-am-color]').oninput = (e) => {
        const nextColor = e.target.value || '#0284c7';
        if (isEditingMaster()) {
          ed.masterMeta.color = nextColor;
        } else if (ed.catRoutes[ed.targetId]) {
          ed.catRoutes[ed.targetId].meta.color = nextColor;
        } else {
          setActiveDraft([], { color: nextColor });
        }
        ed.dirty = true;
        redrawMap(false);
      };
    }
    if (q('[data-am-revert-cat]')) {
      q('[data-am-revert-cat]').onclick = () => {
        if (isEditingMaster()) return;
        const cName = getActiveCatObj()?.name || '本組';
        if (!confirm(`確定移除「${cName}」的獨立專屬軌跡，改回沿用全場共用主軌跡嗎？（儲存後生效）`)) return;
        delete ed.catRoutes[ed.targetId];
        ed.dirty = true;
        redrawMap(true);
        App.toast(`↩️ 「${cName}」已改回沿用主軌跡`, 'info');
      };
    }

    // 綁定檔案匯入（Douglas-Peucker 自動抽稀至 400～800 點，本機即時預覽不自動上傳）
    q('[data-am-file]').onchange = async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const text = await f.text();
        const parsed = Geo.parseGpxOrKml(text, f.name);
        const maxPts = isEditingMaster() ? 800 : 600;
        const comp = C.compressTrackPoints
          ? C.compressTrackPoints(parsed.points, { minPoints: Math.min(400, maxPts), maxPoints: maxPts })
          : { rawCount: parsed.points.length, compressedCount: parsed.points.length, points: Geo.simplifyPoints(parsed.points, maxPts), summaryText: `共 ${parsed.points.length} 點` };
        const curColor = getActiveMeta().color || (isEditingMaster() ? '#0284c7' : Geo.getCategoryRouteColor(ed.targetId, evCats));
        setActiveDraft(comp.points, {
          name: f.name.replace(/\.(gpx|kml|geojson|json)$/i, ''),
          source: parsed.format,
          color: curColor,
          rawPointCount: comp.rawCount
        });
        ed.dirty = true;
        if (isEditingMaster()) {
          autoPlaceStationsByKm(true);
          App.toast(`📥 已匯入主軌跡（${parsed.format} · ${comp.summaryText}）並自動貼合站點，請按「💾 儲存路線與標示設定」`, 'success');
        } else {
          redrawMap(true);
          App.toast(`📥 已為「${getActiveCatObj()?.name || '本組'}」匯入專屬軌跡（${comp.summaryText}），請按「💾 儲存路線與標示設定」`, 'success');
        }
      } catch (err) {
        App.toast(`軌跡匯入失敗：${err.message}`, 'error');
      } finally {
        e.target.value = '';
      }
    };

    q('[data-am-add-aux]').onclick = () => {
      const kmInp = q('[data-am-new-aux-km]');
      const nmInp = q('[data-am-new-aux-name]');
      const kmVal = Number(kmInp?.value);
      const nmVal = String(nmInp?.value || '').trim();
      if (!isFinite(kmVal) || kmVal < 0 || !nmVal) {
        return App.toast('請輸入有效里程數 (km) 與標示名稱（例：21.5 / 第一折返點）', 'warn');
      }
      ed.auxMarkers.push({ id: `AUX-${Date.now()}`, km: Number(kmVal.toFixed(2)), name: nmVal });
      ed.auxMarkers.sort((a, b) => Number(a.km || 0) - Number(b.km || 0));
      if (kmInp) kmInp.value = '';
      if (nmInp) nmInp.value = '';
      ed.dirty = true;
      renderStationList();
      redrawMap(false);
      App.toast(`📍 已新增輔助標示點「${nmVal} (${kmVal}K)」（僅供地圖標示，不影響 NFC 站點）`, 'success');
    };

    q('[data-am-demo]').onclick = () => {
      const demoPts = Geo.getDemoRoutePoints(ev.raceType === 'lap_timed' ? 'lap' : 'distance');
      const curColor = getActiveMeta().color || (isEditingMaster() ? '#0284c7' : Geo.getCategoryRouteColor(ed.targetId, evCats));
      setActiveDraft(demoPts, {
        name: ev.raceType === 'lap_timed' ? '大佳河濱繞圈示範線' : '台北河濱示範賽道',
        source: 'demo',
        color: curColor
      });
      ed.dirty = true;
      if (isEditingMaster()) autoPlaceStationsByKm(true);
      else redrawMap(true);
      App.toast(`🎯 已載入台灣示範軌跡至「${isEditingMaster() ? '全場共用主軌跡' : (getActiveCatObj()?.name || '本組')}」！`, 'success');
    };

    q('[data-am-clear-route]').onclick = () => {
      const curPts = getActivePoints();
      if (!curPts.length) return;
      const targetName = isEditingMaster() ? '全場共用主軌跡' : `「${getActiveCatObj()?.name || '本組'}」專屬軌跡`;
      if (!confirm(`確定清除 ${targetName} 嗎？（儲存後生效）`)) return;
      if (isEditingMaster()) ed.masterPoints = [];
      else delete ed.catRoutes[ed.targetId];
      ed.dirty = true;
      redrawMap(false);
    };

    q('[data-am-draw]').onclick = () => {
      ed.drawMode = !ed.drawMode;
      q('[data-am-draw-bar]')?.classList.toggle('hidden', !ed.drawMode);
      if (ed.drawMode && q('[data-am-hint]')) {
        const targetLabel = isEditingMaster() ? '全場共用主軌跡' : `「${getActiveCatObj()?.name || '本組'}」專屬軌跡`;
        q('[data-am-hint]').textContent = `✏️ 繪製模式（${targetLabel}）：依序點擊地圖畫出賽道，畫完點「✅ 完成繪製」。`;
      }
    };
    q('[data-am-undo]').onclick = () => {
      const pts = getActivePoints();
      if (pts.length) {
        pts.pop();
        ed.dirty = true;
        redrawMap(false);
      }
    };
    q('[data-am-draw-done]').onclick = () => {
      ed.drawMode = false;
      q('[data-am-draw-bar]')?.classList.add('hidden');
      const cnt = getActivePoints().length;
      if (isEditingMaster()) autoPlaceStationsByKm(true);
      else redrawMap(true);
      App.toast(`✅ 已完成路線繪製（共 ${cnt} 個節點）`, 'success');
    };

    q('[data-am-sync-km]').onchange = (e) => { ed.syncOfficialKm = Boolean(e.target.checked); };
    q('[data-am-auto-place]').onclick = () => autoPlaceStationsByKm(false);

    q('[data-am-save]').onclick = async () => {
      const saveBtn = q('[data-am-save]');
      if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = '⏳ 批次上傳中…'; }
      try {
        const encodedCatRoutes = {};
        Object.entries(ed.catRoutes).forEach(([cid, cr]) => {
          if (cr && Array.isArray(cr.points) && cr.points.length >= 2) {
            encodedCatRoutes[cid] = Geo.buildCategoryRouteEntry(cr.points, cr.meta || {});
          }
        });
        const customCnt = Object.keys(encodedCatRoutes).length;
        let jsonLen = 0;
        if (ed.masterPoints.length >= 2 || customCnt > 0) {
          const cfgObj = Geo.buildEventRouteConfig(ed.masterPoints, {
            ...ed.masterMeta,
            auxMarkers: ed.auxMarkers,
            categoryRoutes: encodedCatRoutes
          });
          const serialized = JSON.stringify(cfgObj);
          if (serialized.length > 25000) {
            throw new Error(`軌跡設定檔過大（${serialized.length} 字元，上限 25,000 字元），請減少分組軌跡數量`);
          }
          jsonLen = serialized.length;
          ev.routeConfigJson = serialized;
        } else {
          ev.routeConfigJson = '';
        }
        // 單次批次寫入本機並合併一次雲端同步
        await C.TurDB.put('events', ev);
        await App.enqueueSync('saveEvent', { event: ev }, false);

        const sts = getEvStations();
        for (const st of sts) {
          await C.TurDB.put('stations', st);
          await App.enqueueSync('saveStation', { station: st }, false);
        }
        if (App.syncPushNow && App.State.syncMode === 'cloud' && App.State.gasUrl && navigator.onLine) {
          await App.syncPushNow(true);
        }
        ed.dirty = false;
        const dirtyBanner = q('[data-am-dirty-banner]');
        if (dirtyBanner) dirtyBanner.classList.add('hidden');
        App.toast(`✅ 已批次儲存路線與標示設定（${jsonLen ? `${jsonLen.toLocaleString()} 字元 · ` : ''}${sts.length} 管制站 · ${ed.auxMarkers.length} 輔助點）！`, 'success');
        if (onSaved) onSaved();
      } catch (err) {
        App.toast(`儲存失敗：${err.message}`, 'error');
      } finally {
        if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = '💾 儲存路線與標示設定'; }
      }
    };

    q('[data-am-copy-link]').onclick = async () => {
      const base = App.getPublicSiteUrl ? App.getPublicSiteUrl().replace(/#.*$/, '') : `${location.origin}${location.pathname}`;
      const shareUrl = `${base}#scores/live/map/${encodeURIComponent(ev.eventId)}`;
      try {
        await navigator.clipboard.writeText(shareUrl);
        App.toast('🔗 已複製民眾公開即時地圖連結！', 'success');
      } catch (_) {
        prompt('請複製公開即時地圖連結：', shareUrl);
      }
    };

    // 初始化後台地圖（支援 Google Key 驗證失敗時真正自動銷毀並重建為免費 OSM 圖資）
    const initEditorMap = async (provOverride) => {
      const canvasEl = q('[data-am-canvas]');
      if (!canvasEl || destroyed || !hostEl.isConnected) return;
      if (uMap) { try { uMap.destroy(); } catch (_) {} uMap = null; }
      let editorFallbackTriggered = false;
      uMap = new UnifiedMap(canvasEl, {
        onFallback: (msg, meta) => {
          App.toast(msg, 'info');
          if (meta && meta.needReinitOsm && !editorFallbackTriggered && !destroyed && hostEl.isConnected) {
            editorFallbackTriggered = true;
            setTimeout(() => {
              if (!destroyed && hostEl.isConnected) initEditorMap('osm');
            }, 80);
          }
        }
      });
      const initCenter = existingRoute?.center || [25.0726, 121.5335];
      try {
        await uMap.init(provOverride || mapCfg.mapProvider || 'auto', provOverride === 'osm' ? '' : (mapCfg.googleMapsApiKey || ''), initCenter, 13);
        if (destroyed || !hostEl.isConnected) {
          try { uMap.destroy(); } catch (_) {}
          return;
        }
        uMap.onClick((lat, lng) => {
          if (ed.drawMode) {
            const curPts = getActivePoints();
            const nextPts = [...curPts, { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) }];
            setActiveDraft(nextPts);
            ed.dirty = true;
            redrawMap(false);
            return;
          }
          const stObj = App.State.stations.find((s) => s.stationId === ed.selectedStationId);
          if (!stObj) return App.toast('請先在下方點選欲擺放的站點', 'warn');
          const snapPts = getActivePoints().length >= 2 ? getActivePoints() : ed.masterPoints;
          if (snapPts.length >= 2) {
            const hydrated = Geo.hydratePoints(snapPts);
            const snapped = Geo.snapToRoute(hydrated.points, lat, lng);
            stObj.lat = snapped.lat;
            stObj.lng = snapped.lng;
            stObj.routeKm = snapped.routeKm;
            if (ed.syncOfficialKm && ev.raceType !== 'lap_timed') {
              stObj.distanceKm = Number(snapped.routeKm.toFixed(1));
            }
            App.toast(`📍 已將 ${stObj.stationCode} 吸附至軌跡 ${snapped.routeKm} km（距點擊處 ${snapped.distMeters}m）`, 'success');
          } else {
            stObj.lat = Number(lat.toFixed(6));
            stObj.lng = Number(lng.toFixed(6));
            App.toast(`📍 已設定 ${stObj.stationCode} 座標（${stObj.lat}, ${stObj.lng}）`, 'success');
          }
          ed.dirty = true;
          renderStationList();
          redrawMap(false);
        });
        renderStationList();
        redrawMap(true);
      } catch (err) {
        canvasEl.innerHTML = `<div class="p-6 text-center text-rose-600 font-bold">地圖載入失敗：${C.escapeHtml(err.message)}</div>`;
      }
    };
    initEditorMap();

    registerActiveCleanup(hostEl, () => {
      destroyed = true;
      if (uMap) { uMap.destroy(); uMap = null; }
    });
  }

  global.TurMap = {
    Geo,
    SdkLoader,
    UnifiedMap,
    computeLiveMapModel,
    mountPublicLiveMap,
    mountAdminRouteEditor,
    unmount,
    unmountAll
  };
})(window);
