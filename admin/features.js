// admin/features.js

// ============================================================
// FITUR 1: RESET PASSWORD KARYAWAN (OVERRIDE)
// ============================================================

// Fungsi ini akan menimpa fungsi loadKaryawan yang ada di script.js
async function loadKaryawan() {
    const tableBody = document.getElementById('row-karyawan');
    if (!tableBody) return; 

    tableBody.innerHTML = '<tr><td colspan="6" class="text-center">Memuat data (plus fitur baru)...</td></tr>';

    const { data } = await _supabase
        .from('karyawan')
        .select('*, jabatan(id_jabatan, nama_jabatan, gaji_pokok)')
        .order('nama_lengkap', { ascending: true });

    if(data) {
        tableBody.innerHTML = '';
        data.forEach(k => {
            let gaji = k.jabatan ? k.jabatan.gaji_pokok : 0;
            if (k.gaji_custom) gaji = k.gaji_custom;

            let jabatanNama = k.jabatan ? k.jabatan.nama_jabatan : '-';
            let statusNikah = k.status_pernikahan || '-';
            let jabatanId = k.jabatan ? k.jabatan.id_jabatan : ''; 
            
            tableBody.innerHTML += `
                <tr>
                    <td><b>${k.nama_lengkap}</b></td>
                    <td>${jabatanNama}</td>
                    <td><span style="background:#e0f2fe; color:#0284c7; padding:2px 8px; border-radius:4px; font-size:12px;">${statusNikah}</span></td>
                    <td>Rp ${gaji.toLocaleString()}</td>
                    <td>
                        <button onclick="editKaryawan('${k.id_karyawan}', '${k.nama_lengkap}', '${statusNikah}', '${jabatanId}', '${gaji}')" 
                                style="background:#f59e0b; color:white; border:none; padding:6px 10px; border-radius:4px; cursor:pointer; margin-right:5px;" title="Edit Data">
                            <i class="fas fa-edit"></i>
                        </button>

                        <button onclick="resetPassword('${k.email}', '${k.nama_lengkap}')" 
                                style="background:#ef4444; color:white; border:none; padding:6px 10px; border-radius:4px; cursor:pointer;" title="Reset Password">
                            <i class="fas fa-key"></i>
                        </button>
                    </td>
                </tr>
            `;
        });
    }
}

// LOGIKA TOMBOL RESET
async function resetPassword(emailUser, namaUser) {
    if (!emailUser || emailUser === 'undefined' || emailUser === 'null') {
        Swal.fire('Gagal', 'User ini tidak memiliki email terdaftar untuk di-reset.', 'error');
        return;
    }

    const { isConfirmed } = await Swal.fire({
        title: 'Reset Password?',
        text: `Kirim link reset password ke email: ${emailUser}?`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Ya, Kirim Link',
        confirmButtonColor: '#ef4444'
    });

    if (isConfirmed) {
        Swal.fire({title: 'Memproses...', didOpen: () => Swal.showLoading()});

        const { error } = await _supabase.auth.resetPasswordForEmail(emailUser, {
            redirectTo: window.location.origin + '/update-password.html',
        });

        if (!error) {
            Swal.fire('Berhasil', `Link reset terkirim ke ${emailUser}.`, 'success');
        } else {
            Swal.fire('Gagal', error.message, 'error');
        }
    }
}

// --- PENTING: JALANKAN ULANG FUNGSINYA ---
// Baris ini memaksa tabel digambar ulang menggunakan versi baru (yang ada tombol merahnya)
loadKaryawan();