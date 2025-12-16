const SUPABASE_URL = 'https://nbxhhqtjmenfckktbqmw.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5ieGhocXRqbWVuZmNra3RicW13Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjMzNzY4MTUsImV4cCI6MjA3ODk1MjgxNX0.JWaDKzRpVOLj_BbwuqBVvZR4RDnMpRA4nRbiXwBDcmw';

// Init Global
window._supabase = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// Cek Login Owner
const userRaw = localStorage.getItem('onetree_owner');
if (!userRaw) {
    window.location.href = '../index.html';
} else {
    const ownerData = JSON.parse(userRaw);
    const elName = document.getElementById('owner-name');
    const elDate = document.getElementById('date-now');
    
    if(elName) elName.innerText = ownerData.nama_lengkap;
    if(elDate) elDate.innerText = new Date().toLocaleDateString('id-ID', { weekday:'long', year:'numeric', month:'long', day:'numeric' });
}

// Helper Periode
window.getPeriodeIni = function() {
    const d = new Date();
    return `${d.getMonth() + 1}-${d.getFullYear()}`;
}