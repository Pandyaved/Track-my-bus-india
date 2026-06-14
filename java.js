const BUS_SPEED = 25; // km/h
const FETCH_INTERVAL = 2000; // Update buses every 2s
const ANIMATION_INTERVAL = 50;

let userMarker = null, userLat = null, userLng = null;
let routeCoords = [];
let buses = [];
let busMarkers = {};
let busLines = {};
let routeLine = null;

// Track user location
function trackUserLocation(callback){
  if(navigator.geolocation){
    navigator.geolocation.watchPosition(pos=>{
      userLat = pos.coords.latitude;
      userLng = pos.coords.longitude;
      if(userMarker) userMarker.setLatLng([userLat,userLng]);
      else userMarker = L.marker([userLat,userLng], {icon:L.icon({iconUrl:"https://cdn-icons-png.flaticon.com/512/149/149059.png", iconSize:[40,40]})}).addTo(map).bindPopup("📍 You are here");
      map.setView([userLat,userLng], 14);
      if(callback) callback();
    }, err => console.error(err), {enableHighAccuracy:true});
  } else alert("Geolocation not supported");
}

// Distance in km
function getDistance(lat1, lon1, lat2, lon2){
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI/180;
  const dLon = (lon2 - lon1) * Math.PI/180;
  const a = 0.5 - Math.cos(dLat)/2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*(1-Math.cos(dLon))/2;
  return R*2*Math.asin(Math.sqrt(a));
}

// Animate marker
function moveMarker(marker, targetLatLng, busId){
  const currentPos = marker.getLatLng();
  const targetPos = L.latLng(targetLatLng[0], targetLatLng[1]);
  const steps = FETCH_INTERVAL / ANIMATION_INTERVAL;
  const deltaLat = (targetPos.lat - currentPos.lat)/steps;
  const deltaLng = (targetPos.lng - currentPos.lng)/steps;
  let step = 0;
  const animation = setInterval(()=>{
    if(step >= steps){ clearInterval(animation); }
    else {
      const nextPos = L.latLng(currentPos.lat + deltaLat*step, currentPos.lng + deltaLng*step);
      marker.setLatLng(nextPos);
      if(busLines[busId]) busLines[busId].setLatLngs([[userLat,userLng],[nextPos.lat,nextPos.lng]]);
      step++;
    }
  }, ANIMATION_INTERVAL);
}

// Setup simulated buses along route
function setupBuses(){
  buses = [];
  if(routeCoords.length < 2) return;
  for(let i=0;i<3;i++){
    buses.push({id:i+1,posIndex:Math.floor(i*routeCoords.length/3)});
    busMarkers[i+1] = L.marker(routeCoords[buses[i].posIndex], {icon:L.icon({iconUrl:"https://cdn-icons-png.flaticon.com/512/61/61231.png", iconSize:[35,35]})}).addTo(map).bindPopup("🚌 Bus "+(i+1));
    busLines[i+1] = L.polyline([[userLat,userLng],[routeCoords[buses[i].posIndex][0], routeCoords[buses[i].posIndex][1]]], {color:"blue", weight:2, dashArray:"4,8"}).addTo(map);
  }
}

// Update buses and nearest
function updateBuses(){
  if(!routeCoords.length || !userLat || !userLng) return;
  let nearestBus = null, nearestDist = Infinity;

  buses.forEach(bus=>{
    bus.posIndex = (bus.posIndex + 1) % routeCoords.length;
    const pos = routeCoords[bus.posIndex];
    moveMarker(busMarkers[bus.id], pos, bus.id);

    const dist = getDistance(userLat,userLng,pos[0],pos[1]);
    if(dist < nearestDist){
      nearestDist = dist;
      nearestBus = bus;
    }
  });

  if(nearestBus){
    const eta = (nearestDist/BUS_SPEED)*60;
    Object.keys(busLines).forEach(id=>{
      busLines[id].setStyle({color:id==nearestBus.id?"red":"blue", weight:id==nearestBus.id?4:2, dashArray:id==nearestBus.id?"5,10":"4,8"});
    });
    busMarkers[nearestBus.id].bindPopup(`🚌 Bus ${nearestBus.id}<br>📏 Distance: ${nearestDist.toFixed(2)} km<br>⏱ ETA: ${eta.toFixed(0)} min`).openPopup();
    document.getElementById('nearestBusInfo').innerHTML = `<img src="https://cdn-icons-png.flaticon.com/512/61/61231.png"> Nearest Bus: 🚌 Bus ${nearestBus.id} | Distance: ${nearestDist.toFixed(2)} km | ETA: ${eta.toFixed(0)} min`;
  }
}

// Call this after route is drawn
function initBusSimulation(){
  setupBuses();
  setInterval(updateBuses, FETCH_INTERVAL);
}

// Example: after you set routeCoords with your route:
// routeCoords = [[lat1,lng1],[lat2,lng2], ...];
// initBusSimulation();
