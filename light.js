/* The first practice yes on this device lights one window in the HT7 Pay building at anisbuilds.com/city. It sends a random number and "pay", nothing about the purchase. */
window.lightCity = function () {
  try {
    if (localStorage.getItem('ht7-city') === '1') return; var id = localStorage.getItem('ht7-city-id');
    if (!/^[0-9a-f]{32}$/.test(id || '')) { id = Array.from(crypto.getRandomValues(new Uint8Array(16)), function (b) { return b.toString(16).padStart(2, '0'); }).join(''); localStorage.setItem('ht7-city-id', id); }
    fetch('https://connect.anisbuilds.com/api/city', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ part: 'pay', id: id }), keepalive: true }).then(function (r) { if (r.ok) localStorage.setItem('ht7-city', '1'); }).catch(function () {});
  } catch (e) {}
};
