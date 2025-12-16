// FILE: owner/js/main.js

window.switchTab = function(tabName) {
    document.querySelectorAll('.tab-content').forEach(el => el.style.display = 'none');
    document.querySelectorAll('.sidebar a').forEach(el => el.classList.remove('active'));
    
    document.getElementById(`tab-${tabName}`).style.display = 'block';
    
    const menus = document.querySelectorAll('.sidebar .menu a');
    if (tabName === 'overview') menus[0].classList.add('active');
    if (tabName === 'approval') menus[1].classList.add('active');
    if (tabName === 'gaji') menus[2].classList.add('active');

    // REFRESH DATA (Pakai window.)
    if (tabName === 'overview' && window.loadStats) window.loadStats();
    if (tabName === 'approval' && window.loadApprovalData) window.loadApprovalData();
    if (tabName === 'gaji' && window.loadGajiData) window.loadGajiData();
}

window.logout = function() {
    if (confirm('Keluar dari Panel Owner?')) {
        localStorage.removeItem('onetree_owner');
        window.location.href = '../index.html';
    }
}
// Global Sync Saldo
window.syncSaldo = async function() {
    if (!confirm("Hitung ulang sisa cuti berdasarkan data Approved?")) return;
    alert("Fitur Sync Saldo berjalan (Silakan copy logic penuh jika diperlukan).");
};
// Init
document.addEventListener('DOMContentLoaded', () => {
    // Panggil fungsi global
    if(window.loadStats) window.loadStats();
    if(window.loadApprovalData) window.loadApprovalData();
});