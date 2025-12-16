window.loadApprovalData = async function() {
    const cutiBody = document.getElementById('list-cuti');
    const lemburBody = document.getElementById('list-lembur');
    
    if(cutiBody) cutiBody.innerHTML = '<tr><td colspan="5" class="text-center">Memuat data...</td></tr>';

    try {
        // 1. LOAD CUTI
        const { data: cutiList } = await window._supabase
            .from('form_pengajuan_cuti')
            .select('*, karyawan(nama_lengkap), master_cuti(nama_cuti)')
            .in('status_cuti', ['Pending', 'Approved'])
            .order('id_pengajuan_cuti', { ascending: false });

        if(cutiBody) {
            cutiBody.innerHTML = '';
            if (cutiList && cutiList.length > 0) {
                cutiList.forEach(item => {
                    const idCuti = item.id_pengajuan_cuti;
                    let btn = '';
                    let statusBadge = '';

                    if(item.status_cuti === 'Pending') {
                        btn = `<button class="btn-approve" onclick="aksiCuti(${idCuti}, 'Approved')" title="Terima"><i class="fas fa-check"></i></button>
                               <button class="btn-reject" onclick="aksiCuti(${idCuti}, 'Rejected')" title="Tolak"><i class="fas fa-times"></i></button>`;
                        statusBadge = `<span style="background:#fef3c7; color:#92400e; padding:2px 5px; border-radius:4px; font-size:10px;">Pending</span>`;
                    } else {
                        btn = `<button class="btn-reject" onclick="aksiCuti(${idCuti}, 'Rejected')" title="Batalkan" style="font-size:11px; padding:5px 8px;"><i class="fas fa-undo"></i> Batal</button>`;
                        statusBadge = `<span style="background:#d1fae5; color:#065f46; padding:2px 5px; border-radius:4px; font-size:10px;">Approved</span>`;
                    }

                    cutiBody.innerHTML += `
                        <tr>
                            <td><b>${item.karyawan?.nama_lengkap}</b></td>
                            <td>${item.master_cuti?.nama_cuti}</td>
                            <td>${item.tanggal_mulai}</td>
                            <td>${item.deskripsi_cuti}</td>
                            <td>${statusBadge} ${btn}</td>
                        </tr>`;
                });
            } else {
                cutiBody.innerHTML = `<tr><td colspan="5" class="text-center">Tidak ada data.</td></tr>`;
            }
        }

        // 2. LOAD LEMBUR
        if(lemburBody) {
            const { data: lemburList } = await window._supabase
                .from('form_pengajuan_lembur')
                .select('*, karyawan(nama_lengkap)')
                .eq('status_lembur', 'Pending')
                .order('id_pengajuan_lembur', { ascending: false });

            lemburBody.innerHTML = '';
            if (lemburList && lemburList.length > 0) {
                lemburList.forEach(item => {
                    const idLembur = item.id_pengajuan_lembur;
                    lemburBody.innerHTML += `
                        <tr>
                            <td><b>${item.karyawan?.nama_lengkap}</b></td>
                            <td>${item.jam_mulai} - ${item.jam_selesai}</td>
                            <td>${item.keterangan}</td>
                            <td>
                                <button class="btn-approve" onclick="aksiLembur(${idLembur}, 'Approved')"><i class="fas fa-check"></i></button>
                                <button class="btn-reject" onclick="aksiLembur(${idLembur}, 'Rejected')"><i class="fas fa-times"></i></button>
                            </td>
                        </tr>`;
                });
            } else {
                lemburBody.innerHTML = `<tr><td colspan="4" class="text-center">Tidak ada lembur pending.</td></tr>`;
            }
        }

    } catch (err) { console.error(err); }
};

window.aksiCuti = async function(idPengajuan, statusBaru) {
    if(!confirm(`Yakin ubah status jadi ${statusBaru}?`)) return;
    
    try {
        const { data: reqData } = await window._supabase
            .from('form_pengajuan_cuti').select('*').eq('id_pengajuan_cuti', idPengajuan).single();

        if (!reqData) throw new Error("Data tidak ditemukan.");

        const statusLama = reqData.status_cuti.trim(); 
        const idKaryawan = reqData.id_karyawan;

        const d1 = new Date(reqData.tanggal_mulai);
        const d2 = new Date(reqData.tanggal_selesai);
        const durasiHari = Math.ceil(Math.abs(d2 - d1) / (1000 * 60 * 60 * 24)) + 1;

        let { data: saldoData } = await window._supabase
            .from('saldo_cuti').select('*').eq('id_karyawan', idKaryawan).single();

        if (!saldoData) {
            const { data: newSaldo } = await window._supabase
                .from('saldo_cuti').insert({ id_karyawan: idKaryawan, jatah_tahunan: 12, sudah_terpakai: 0 }).select().single();
            saldoData = newSaldo;
        }

        let terpakai = parseInt(saldoData.sudah_terpakai) || 0;
        let updateSaldo = false;

        // LOGIKA POTONG/REFUND
        if (statusLama === 'Pending' && statusBaru === 'Approved') {
            terpakai += durasiHari;
            if (terpakai > saldoData.jatah_tahunan) {
                alert("Gagal: Saldo tidak cukup.");
                return;
            }
            updateSaldo = true;
        } else if (statusLama === 'Approved' && statusBaru === 'Rejected') {
            terpakai -= durasiHari;
            if (terpakai < 0) terpakai = 0;
            updateSaldo = true;
        }

        if (updateSaldo) {
            await window._supabase.from('saldo_cuti').update({ sudah_terpakai: terpakai }).eq('id', saldoData.id);
        }

        await window._supabase.from('form_pengajuan_cuti').update({ status_cuti: statusBaru }).eq('id_pengajuan_cuti', idPengajuan);

        alert(`Sukses! Status sekarang: ${statusBaru}`);
        window.loadApprovalData();
        window.loadStats();

    } catch (err) {
        console.error(err);
        alert("Error: " + err.message);
    }
};

window.aksiLembur = async function(id, status) {
    if(!confirm(`Ubah status menjadi ${status}?`)) return;
    await window._supabase.from('form_pengajuan_lembur').update({ status_lembur: status }).eq('id_pengajuan_lembur', id);
    window.loadApprovalData();
    window.loadStats();
};