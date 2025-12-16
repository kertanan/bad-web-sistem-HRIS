// admin/script.js

const SUPABASE_URL = 'https://nbxhhqtjmenfckktbqmw.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5ieGhocXRqbWVuZmNra3RicW13Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjMzNzY4MTUsImV4cCI6MjA3ODk1MjgxNX0.JWaDKzRpVOLj_BbwuqBVvZR4RDnMpRA4nRbiXwBDcmw';
const _supabase = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// --- CEK SESI ---
const userRaw = localStorage.getItem('onetree_admin'); 
if (!userRaw) window.location.href = '../index.html';
const userData = JSON.parse(userRaw);
document.getElementById('admin-name').innerText = userData.nama_lengkap;

// --- NAVIGASI ---
function switchTab(tab) {
    document.querySelectorAll('.tab-content').forEach(el => el.style.display = 'none');
    document.querySelectorAll('.sidebar a').forEach(el => el.classList.remove('active'));
    document.getElementById(`tab-${tab}`).style.display = 'block';
    
    // Set active link manual
    const links = document.querySelectorAll('.sidebar .menu a');
    if(tab === 'karyawan') { loadKaryawan(); links[0].classList.add('active'); }
    if(tab === 'absensi') { loadDropdownKaryawan(); links[1].classList.add('active'); }
}

// ============================================================
// 1. READ KARYAWAN (Dengan Logika Gaji Custom)
// ============================================================
async function loadKaryawan() {
    const tableBody = document.getElementById('row-karyawan');
    tableBody.innerHTML = '<tr><td colspan="5" class="text-center">Memuat data...</td></tr>';

    const { data, error } = await _supabase
        .from('karyawan')
        .select('*, jabatan(id_jabatan, nama_jabatan, gaji_pokok)') 
        .order('nama_lengkap', { ascending: true });

    if(data) {
        tableBody.innerHTML = '';
        data.forEach(k => {
            // LOGIKA GAJI:
            // Jika ada gaji_custom (manual), pakai itu. Jika tidak, pakai gaji standar jabatan.
            let gajiFinal = k.gaji_custom ? k.gaji_custom : (k.jabatan ? k.jabatan.gaji_pokok : 0);
            
            let jabatanNama = k.jabatan ? k.jabatan.nama_jabatan : '-';
            let statusNikah = k.status_pernikahan || '-';
            let jabatanId = k.jabatan ? k.jabatan.id_jabatan : ''; 
            
            // Penanda visual jika gaji ini adalah custom/manual
            let badgeGaji = k.gaji_custom ? 
                '<span style="font-size:10px; background:#d1fae5; color:green; padding:2px 4px; border-radius:4px;">Manual</span>' : '';

            tableBody.innerHTML += `
                <tr>
                    <td><b>${k.nama_lengkap}</b></td>
                    <td>${jabatanNama}</td>
                    <td><span style="background:#e0f2fe; color:#0284c7; padding:2px 8px; border-radius:4px; font-size:12px;">${statusNikah}</span></td>
                    <td>Rp ${gajiFinal.toLocaleString()} ${badgeGaji}</td>
                    <td>
                        <button onclick="editKaryawan('${k.id_karyawan}', '${k.nama_lengkap}', '${statusNikah}', '${jabatanId}', '${gajiFinal}')" 
                                style="background:#f59e0b; color:white; border:none; padding:6px 10px; border-radius:4px; cursor:pointer;">
                            <i class="fas fa-edit"></i> Edit
                        </button>
                    </td>
                </tr>
            `;
        });
    }
}

// ============================================================
// 2. EDIT DATA (BISA KETIK GAJI MANUAL)
// ============================================================
async function editKaryawan(idKaryawan, nama, statusLama, jabatanIdLama, gajiSekarang) {
    const { value: formValues } = await Swal.fire({
        title: `Edit: ${nama}`,
        html:
            `<div style="text-align:left; font-size:12px; font-weight:bold; margin-bottom:5px;">1. Status Pernikahan</div>` +
            `<select id="edit-status" class="swal2-input" style="margin-top:0;">
                <option value="Lajang" ${statusLama=='Lajang'?'selected':''}>Lajang</option>
                <option value="Menikah" ${statusLama=='Menikah'?'selected':''}>Menikah</option>
                <option value="Cerai" ${statusLama=='Cerai'?'selected':''}>Cerai</option>
            </select>` +
            
            `<div style="text-align:left; font-size:12px; font-weight:bold; margin-top:15px; margin-bottom:5px;">2. Jabatan (Role)</div>` +
            `<select id="edit-jabatan" class="swal2-input" style="margin-top:0;">
                <option value="1" ${jabatanIdLama=='1'?'selected':''}>Senior Engineer</option>
                <option value="2" ${jabatanIdLama=='2'?'selected':''}>Junior Engineer</option>
                <option value="3" ${jabatanIdLama=='3'?'selected':''}>Manager</option>
                <option value="4" ${jabatanIdLama=='4'?'selected':''}>Admin</option>
            </select>` +

            `<div style="text-align:left; font-size:12px; font-weight:bold; margin-top:15px; margin-bottom:5px;">3. Gaji Final (Ketik Angka)</div>` +
            `<input id="edit-gaji" type="number" class="swal2-input" style="margin-top:0;" 
                    placeholder="Contoh: 5000000" value="${gajiSekarang}">` +
            `<div style="text-align:left; color:gray; font-size:11px;">*Ketik manual angka gaji di sini (tanpa titik/koma) untuk menaikkan gaji tanpa ubah jabatan.</div>`,
        
        focusConfirm: false,
        showCancelButton: true,
        confirmButtonText: 'Simpan Perubahan',
        preConfirm: () => {
            return {
                status: document.getElementById('edit-status').value,
                jabatan: document.getElementById('edit-jabatan').value,
                gaji: document.getElementById('edit-gaji').value
            }
        }
    });

    if (formValues) {
        if(!formValues.jabatan || !formValues.gaji) {
            Swal.fire('Gagal', 'Jabatan dan Gaji tidak boleh kosong', 'error');
            return;
        }

        const { error } = await _supabase
            .from('karyawan')
            .update({ 
                status_pernikahan: formValues.status,
                jabatan_id: parseInt(formValues.jabatan),
                gaji_custom: parseInt(formValues.gaji) // INI YANG MENYIMPAN GAJI MANUAL
            })
            .eq('id_karyawan', idKaryawan); 

        if(!error) {
            Swal.fire('Sukses', 'Data gaji & jabatan diperbarui.', 'success');
            loadKaryawan();
        } else {
            Swal.fire('Gagal', error.message, 'error');
        }
    }
}

// ============================================================
// 3. TAMBAH STAFF (CREATE)
// ============================================================
async function bukaModalTambah() {
    // Sama seperti sebelumnya, tapi kita tambah field gaji manual opsional
    // Untuk mempersingkat, pakai logika standar jabatan dulu saat register awal
    const { value: formValues } = await Swal.fire({
        title: 'Tambah Staff Baru',
        html:
            `<input id="swal-nama" class="swal2-input" placeholder="Nama Lengkap">` +
            `<input id="swal-email" class="swal2-input" placeholder="Email">` +
            `<select id="swal-status" class="swal2-input">
                <option value="" disabled selected>Status Pernikahan</option>
                <option value="Lajang">Lajang</option>
                <option value="Menikah">Menikah</option>
            </select>` +
            `<select id="swal-jabatan-id" class="swal2-input">
                <option value="" disabled selected>Pilih Jabatan</option>
                <option value="1">Senior Engineer</option>
                <option value="2">Junior Engineer</option>
                <option value="3">Manager</option>
                <option value="4">Admin</option>
            </select>` +
            `<select id="swal-role" class="swal2-input">
                <option value="karyawan">Role: Karyawan Biasa</option>
                <option value="admin">Role: Admin</option>
                <option value="owner">Role: Owner</option>
            </select>`,
        focusConfirm: false, showCancelButton: true, confirmButtonText: 'Simpan',
        preConfirm: () => {
            return [
                document.getElementById('swal-nama').value,
                document.getElementById('swal-email').value,
                document.getElementById('swal-status').value,
                document.getElementById('swal-jabatan-id').value,
                document.getElementById('swal-role').value
            ]
        }
    });

    if (formValues) {
        const [nama, email, status, jabatanId, role] = formValues;
        if (!nama || !jabatanId) return Swal.fire('Gagal', 'Lengkapi data!', 'warning');

        const { error } = await _supabase
            .from('karyawan')
            .insert({
                nama_lengkap: nama,
                status_pernikahan: status,
                jabatan_id: parseInt(jabatanId),
                role: role,
                gaji_custom: null // Default null (ikut standar jabatan)
            });

        if (!error) { Swal.fire('Berhasil!', 'Staff tersimpan.', 'success'); loadKaryawan(); } 
        else { Swal.fire('Gagal', error.message, 'error'); }
    }
}

// --- FUNGSI LAIN (TETAP SAMA) ---
async function loadDropdownKaryawan() { /* Copy dari kode sebelumnya */
    const select = document.getElementById('manual-nama');
    const { data } = await _supabase.from('karyawan').select('id_karyawan, nama_lengkap');
    if(data) { select.innerHTML = ''; data.forEach(k => select.innerHTML += `<option value="${k.id_karyawan}">${k.nama_lengkap}</option>`); }
    document.getElementById('manual-tanggal').value = new Date().toISOString().split('T')[0];
}
async function submitAbsenManual() { /* Copy dari kode sebelumnya */ 
    const idKaryawan = document.getElementById('manual-nama').value;
    const tanggal = document.getElementById('manual-tanggal').value;
    const status = document.getElementById('manual-status').value;
    const jam = document.getElementById('manual-jam').value;
    const fullTimestamp = `${tanggal}T${jam}:00`;

    const { error } = await _supabase.from('absensi').insert({
        id_karyawan: idKaryawan, tanggal_absensi: tanggal, jam_masuk: fullTimestamp, status_kehadiran: status
    });
    if(error) Swal.fire('Gagal', error.message, 'error'); else Swal.fire('Berhasil', 'Absen tersimpan.', 'success');
}
function logout() {
    if(confirm('Keluar?')) { localStorage.removeItem('onetree_admin'); window.location.href = '../index.html'; }
}
async function downloadLaporanKaryawan() {
    Swal.fire({title: 'Sedang download...', didOpen: () => Swal.showLoading()});

    try {
        // 1. Ambil Data dari Supabase
        const { data: karyawan, error } = await _supabase
            .from('karyawan')
            .select('nama_lengkap, email, role, status_pernikahan, jabatan(nama_jabatan, gaji_pokok)');

        if (error) throw error;

        // 2. Rapikan Data untuk Excel (Flattening)
        const dataExcel = karyawan.map(k => ({
            "Nama Lengkap": k.nama_lengkap,
            "Jabatan": k.jabatan?.nama_jabatan || '-',
            "Gaji Pokok": k.jabatan?.gaji_pokok || 0,
            "Status Nikah": k.status_pernikahan,
            "Email": k.email,
            "Role": k.role
        }));

        // 3. Buat File Excel
        const worksheet = XLSX.utils.json_to_sheet(dataExcel);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Data Karyawan");

        // 4. Download File
        XLSX.writeFile(workbook, "Laporan_Karyawan_OneTree.xlsx");
        
        Swal.close();

    } catch (err) {
        console.error(err);
        Swal.fire('Gagal', err.message, 'error');
    }
}
loadKaryawan();