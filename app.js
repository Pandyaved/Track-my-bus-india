// app.js
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const vehicles = {};

// Serve frontend
app.get("/", (_req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Offline Bus Tracker (India)</title>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style>
    html, body, #map { height: 100%; margin: 0; }
    .panel {
      position: absolute; top: 10px; left: 10px; z-index: 1000;
      background: white; padding: 10px; border-radius: 8px;
      box-shadow: 0 2px 10px rgba(0,0,0,.2);
      font-family: system-ui, sans-serif; font-size: 14px;
      width: 220px;
      max-height: 95%;
      overflow-y: auto;
    }
    input, button { margin: 4px 0; padding: 6px; font-size: 13px; width: 100%; }
    ul { padding-left: 18px; font-size: 12px; }
    li { margin: 2px 0; }
    /* === Leaflet CSS (inline) === */
    .leaflet-pane, .leaflet-tile, .leaflet-marker-icon,
    .leaflet-marker-shadow, .leaflet-tile-container,
    .leaflet-pane > svg, .leaflet-pane > canvas,
    .leaflet-zoom-box, .leaflet-image-layer,
    .leaflet-layer { position: absolute; left: 0; top: 0; }
    .leaflet-container { overflow: hidden; }
    .leaflet-tile { filter: brightness(0.95); }
    .leaflet-container { background: #ddd; outline: 0; }
    .leaflet-control { position: relative; z-index: 800; pointer-events: visiblePainted; pointer-events: auto; }
    .leaflet-marker-icon { cursor: pointer; }
  </style>
</head>
<body>
  <div class="panel">
    <b>🚌 Bus Tracker (Offline)</b><br><br>
    <label>Vehicle ID:</label>
    <input id="vehicleId" value="BUS-101"/>
    <button id="driverBtn">Driver Mode</button>
    <button id="riderBtn">Rider Mode</button>
    <div id="status"></div>
    <hr>
    <b>Add Stop</b><br>
    <input id="stopName" placeholder="Stop Name"/>
    <input id="stopLat" placeholder="Latitude"/>
    <input id="stopLon" placeholder="Longitude"/>
    <button id="addStopBtn">➕ Add Stop</button>
    <b>Stops:</b>
    <ul id="stopList"></ul>
  </div>
  <div id="map"></div>

  <script src="/socket.io/socket.io.js"></script>

  <!-- === Leaflet JS (inline mini) === -->
  <script>
  class MiniMap {
    constructor(id, opts) {
      this.el = document.getElementById(id);
      this.center = opts.center || [0,0];
      this.zoom = opts.zoom || 2;
      this.layers = [];
      this.el.style.position="relative";
    }
    setView(center, zoom){ this.center=center; this.zoom=zoom; return this; }
    addLayer(layer){ this.layers.push(layer); layer.addTo(this); }
  }
  class Marker {
    constructor(latlng, opts={}){ this.latlng=latlng; this.opts=opts; }
    addTo(map){
      const div=document.createElement("div");
      div.style.position="absolute";
      div.style.width="24px";div.style.height="24px";
      div.innerHTML=this.opts.iconHtml||"🚍";
      map.el.appendChild(div);
      this.el=div; this.map=map;
      this.setLatLng(this.latlng);
      return this;
    }
    setLatLng(latlng){
      this.latlng=latlng;
      const [lat,lon]=latlng;
      const x=150+lon*2; const y=150-lat*2;
      if(this.el){ this.el.style.left=x+"px"; this.el.style.top=y+"px"; }
    }
    bindPopup(html){ this.el.title=html; }
  }
  const L={ map:(id)=>new MiniMap(id,{center:[23.0,72.5],zoom:13}),
            marker:(latlng,opts)=>new Marker(latlng,opts)};
  </script>

  <script>
    const map = L.map('map').setView([23.0225, 72.5714], 13);

    const statusEl = document.getElementById("status");
    const vehicleIdInput = document.getElementById("vehicleId");
    const socket = io();
    const markers = {};
    const stops = [];

    function addStop(name, lat, lon) {
      const stop = { name, lat: parseFloat(lat), lon: parseFloat(lon) };
      stops.push(stop);
      const li = document.createElement("li");
      li.textContent = stop.name + " (" + stop.lat.toFixed(4) + ", " + stop.lon.toFixed(4) + ")";
      document.getElementById("stopList").appendChild(li);
    }

    document.getElementById("addStopBtn").onclick = () => {
      const name = document.getElementById("stopName").value.trim();
      const lat = parseFloat(document.getElementById("stopLat").value);
      const lon = parseFloat(document.getElementById("stopLon").value);
      if (!name || isNaN(lat) || isNaN(lon)) {
        alert("Enter valid stop details!");
        return;
      }
      addStop(name, lat, lon);
      document.getElementById("stopName").value = "";
      document.getElementById("stopLat").value = "";
      document.getElementById("stopLon").value = "";
    };

    function distanceKm(lat1, lon1, lat2, lon2) {
      const R = 6371;
      const dLat = (lat2-lat1) * Math.PI/180;
      const dLon = (lon2-lon1) * Math.PI/180;
      const a = Math.sin(dLat/2)*Math.sin(dLat/2) +
                Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180) *
                Math.sin(dLon/2)*Math.sin(dLon/2);
      return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    }

    function riderMode() {
      statusEl.innerHTML = "📍 Rider Mode: Watching buses with ETA...";
      socket.on("vehicle_update", ({ vehicle }) => {
        const id = vehicle.vehicleId;
        if (!markers[id]) {
          markers[id] = L.marker([vehicle.lat, vehicle.lon], {
            iconHtml: "🚍"
          }).addTo(map);
        }
        markers[id].setLatLng([vehicle.lat, vehicle.lon]);

        let nearestStop = null;
        let minDist = Infinity;
        for (const stop of stops) {
          const d = distanceKm(vehicle.lat, vehicle.lon, stop.lat, stop.lon);
          if (d < minDist) {
            minDist = d;
            nearestStop = stop;
          }
        }
        let etaMin = "N/A";
        if (nearestStop && vehicle.speedKph > 1) {
          etaMin = (minDist / (vehicle.speedKph/60)).toFixed(1);
        }
        markers[id].bindPopup(
          \`Bus \${id}\\nSpeed: \${(vehicle.speedKph||0).toFixed(1)} km/h\\nNext Stop: \${nearestStop ? nearestStop.name : "-"}\\nETA: \${etaMin} min\`
        );
      });
    }

    function driverMode() {
      const vehicleId = vehicleIdInput.value.trim();
      if (!vehicleId) { alert("Enter vehicle ID!"); return; }
      statusEl.innerHTML = "🚌 Driver Mode: Sharing GPS...";
      if (!navigator.geolocation) {
        statusEl.innerHTML = "❌ GPS not supported!";
        return;
      }
      navigator.geolocation.watchPosition(pos => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const speedKph = pos.coords.speed ? pos.coords.speed*3.6 : 20;
        socket.emit("driver_update", {
          vehicleId, routeId: "R1",
          lat, lon, speedKph, heading: pos.coords.heading || 0, timestamp: Date.now()
        });
        statusEl.innerHTML = \`✅ Sent (\${vehicleId}): \${lat.toFixed(4)}, \${lon.toFixed(4)}\`;
      }, err => {
        statusEl.innerHTML = "GPS Error: " + err.message;
      }, { enableHighAccuracy: true });
    }

    document.getElementById("driverBtn").onclick = driverMode;
    document.getElementById("riderBtn").onclick = riderMode;
  </script>
</body>
</html>`);
});

// WebSocket handling
io.on("connection", (socket) => {
  socket.on("driver_update", (data) => {
    if (!data.vehicleId) return;
    vehicles[data.vehicleId] = data;
    io.emit("vehicle_update", { vehicle: data });
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`✅ Offline server running at http://localhost:${PORT}`);
});
