# DEBUG GUIDE: Server Error 500 saat Create Kas

## Error yang Terjadi
- Frontend: "Server error (500+)"
- Endpoint: POST `http://192.168.1.9:8000/api/kaskeluar/create`
- Backend menolak dengan status 500

## Step-by-Step Debugging

### LANGKAH 1: Cek Laravel Error Log (WAJIB!)

```bash
# Terminal di server backend
tail -f storage/logs/laravel.log
```

**Lalu test create dari app.** Lihat error apa yang keluar di log. **Copy error message lengkap.**

---

### LANGKAH 2: Verifikasi Database Structure

Di MySQL/PhpMyAdmin console, jalankan:

```sql
-- Cek tabel kas
SHOW COLUMNS FROM kas_2210018;

-- Expected output:
-- id | int(11) | PRIMARY KEY
-- notrans_2210018 | varchar(255) | UNIQUE
-- tanggal_2210018 | date
-- jumlahuang_2210018 | decimal(15,2)
-- keterangan_2210018 | varchar(255)
-- jenis_2210018 | enum('masuk','keluar')
-- iduser_2210018 | bigint(20) unsigned
-- created_at, updated_at | timestamp

-- Cek tabel saldo
SHOW COLUMNS FROM saldouser_2210018;

-- Expected output:
-- id | int(11) | PRIMARY KEY
-- iduser_2210018 | bigint(20) unsigned | UNIQUE
-- jumlahsaldo_2210018 | decimal(15,2)
```

**Jika ada kolom yang berbeda nama, itu masalahnya!**

---

### LANGKAH 3: Test Model di Tinker

```bash
php artisan tinker
```

Dalam tinker:

```php
# Test Kas Model
$kas = App\Models\Kas::create([
    'notrans_2210018' => 'K0201' . rand(1000,9999),
    'tanggal_2210018' => '2026-01-02',
    'jumlahuang_2210018' => 300000,
    'keterangan_2210018' => 'Test',
    'jenis_2210018' => 'keluar',
    'iduser_2210018' => 10, // ganti dengan user ID yang ada
]);

# Lihat apakah berhasil
$kas;

# Test SaldoUser Model
$saldo = App\Models\SaldoUser2210018::where('iduser_2210018', 10)->first();
$saldo;

# Update saldo
$saldo->jumlahsaldo_2210018 -= 300000;
$saldo->save();
```

**Jika error di sini, itu masalah model atau table.**

---

### LANGKAH 4: Verifikasi Controller

Di `app/Http/Controllers/KasController.php`, ensure ini ada:

```php
<?php

namespace App\Http\Controllers;

use App\Models\Kas;
use App\Models\SaldoUser2210018;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class KasController extends Controller
{
    // KASKELUAR
    public function getDataKasKeluar(Request $request)
    {
        $user = $request->user();
        $data = Kas::where('jenis_2210018', 'keluar')
            ->where('iduser_2210018', $user->id)
            ->orderBy('created_at', 'desc')
            ->get();

        return response()->json(['data' => $data]);
    }

    public function insertDataKasKeluar(Request $request)
    {
        // Validasi
        $validated = $request->validate([
            'tgl' => 'required|date',
            'jmluang' => 'required|numeric|min:1',
            'ket' => 'required|string|max:255',
        ]);

        DB::beginTransaction();
        try {
            $user = $request->user();
            \Log::info('Create KasKeluar:', ['user_id' => $user->id, 'payload' => $validated]);

            // Create kas record
            $kas = Kas::create([
                'notrans_2210018'    => $this->createNoTransaksiKasKeluar($validated['tgl']),
                'tanggal_2210018'    => $validated['tgl'],
                'jumlahuang_2210018' => $validated['jmluang'],
                'keterangan_2210018' => $validated['ket'],
                'jenis_2210018'      => 'keluar',
                'iduser_2210018'     => $user->id,
            ]);

            \Log::info('Kas created:', ['kas' => $kas->toArray()]);

            // Update saldo
            $saldo = SaldoUser2210018::where('iduser_2210018', $user->id)->first();
            \Log::info('Current saldo:', ['saldo' => $saldo ? $saldo->toArray() : 'NOT FOUND']);

            if (!$saldo) {
                \Log::warning('Saldo not found, creating new', ['user_id' => $user->id]);
                $saldo = SaldoUser2210018::create([
                    'iduser_2210018' => $user->id,
                    'jumlahsaldo_2210018' => 0,
                ]);
            }

            $oldSaldo = $saldo->jumlahsaldo_2210018;
            $saldo->jumlahsaldo_2210018 -= $validated['jmluang'];
            $saldo->save();

            \Log::info('Saldo updated:', [
                'user_id' => $user->id,
                'old_saldo' => $oldSaldo,
                'amount' => $validated['jmluang'],
                'new_saldo' => $saldo->jumlahsaldo_2210018,
            ]);

            DB::commit();

            return response()->json([
                'message' => 'Data kas keluar berhasil ditambahkan',
                'data' => $kas
            ], 201);

        } catch (\Exception $e) {
            DB::rollBack();
            \Log::error('Create KasKeluar failed:', [
                'message' => $e->getMessage(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
                'trace' => $e->getTraceAsString(),
            ]);

            return response()->json([
                'message' => 'Error: ' . $e->getMessage(),
                'error' => class_basename($e),
            ], 500);
        }
    }

    public function updateDataKasKeluar(Request $request, $notrans)
    {
        $validated = $request->validate([
            'tgl' => 'required|date',
            'jmluang' => 'required|numeric|min:1',
            'ket' => 'required|string|max:255',
        ]);

        DB::beginTransaction();
        try {
            $user = $request->user();

            $kas = Kas::where('notrans_2210018', $notrans)
                ->where('iduser_2210018', $user->id)
                ->where('jenis_2210018', 'keluar')
                ->firstOrFail();

            $oldAmount = $kas->jumlahuang_2210018;

            $kas->tanggal_2210018 = $validated['tgl'];
            $kas->jumlahuang_2210018 = $validated['jmluang'];
            $kas->keterangan_2210018 = $validated['ket'];
            $kas->save();

            // Update saldo dengan difference
            $difference = $oldAmount - $validated['jmluang'];
            if ($difference != 0) {
                $saldo = SaldoUser2210018::where('iduser_2210018', $user->id)->first();
                if ($saldo) {
                    $saldo->jumlahsaldo_2210018 += $difference;
                    $saldo->save();
                }
            }

            DB::commit();

            return response()->json([
                'message' => 'Data kas keluar berhasil diperbarui',
                'data' => $kas
            ]);

        } catch (\Exception $e) {
            DB::rollBack();
            \Log::error('Update KasKeluar failed:', ['error' => $e->getMessage()]);
            return response()->json([
                'message' => 'Error: ' . $e->getMessage(),
            ], 500);
        }
    }

    public function deleteDataKasKeluar(Request $request, $notrans)
    {
        DB::beginTransaction();
        try {
            $user = $request->user();

            $kas = Kas::where('notrans_2210018', $notrans)
                ->where('iduser_2210018', $user->id)
                ->where('jenis_2210018', 'keluar')
                ->firstOrFail();

            $amount = $kas->jumlahuang_2210018;

            // Reverse saldo
            $saldo = SaldoUser2210018::where('iduser_2210018', $user->id)->first();
            if ($saldo) {
                $saldo->jumlahsaldo_2210018 += $amount;
                $saldo->save();
            }

            $kas->delete();

            DB::commit();

            return response()->json(['message' => 'Data kas keluar berhasil dihapus']);

        } catch (\Exception $e) {
            DB::rollBack();
            \Log::error('Delete KasKeluar failed:', ['error' => $e->getMessage()]);
            return response()->json(['message' => 'Error: ' . $e->getMessage()], 500);
        }
    }

    // KASMASUK (same pattern)
    public function getDataKasMasuk(Request $request)
    {
        $user = $request->user();
        $data = Kas::where('jenis_2210018', 'masuk')
            ->where('iduser_2210018', $user->id)
            ->orderBy('created_at', 'desc')
            ->get();

        return response()->json(['data' => $data]);
    }

    public function insertDataKasMasuk(Request $request)
    {
        $validated = $request->validate([
            'tgl' => 'required|date',
            'jmluang' => 'required|numeric|min:1',
            'ket' => 'required|string|max:255',
        ]);

        DB::beginTransaction();
        try {
            $user = $request->user();

            $kas = Kas::create([
                'notrans_2210018'    => $this->createNoTransaksiKasMasuk($validated['tgl']),
                'tanggal_2210018'    => $validated['tgl'],
                'jumlahuang_2210018' => $validated['jmluang'],
                'keterangan_2210018' => $validated['ket'],
                'jenis_2210018'      => 'masuk',
                'iduser_2210018'     => $user->id,
            ]);

            $saldo = SaldoUser2210018::where('iduser_2210018', $user->id)->first();
            if (!$saldo) {
                $saldo = SaldoUser2210018::create([
                    'iduser_2210018' => $user->id,
                    'jumlahsaldo_2210018' => 0,
                ]);
            }

            $saldo->jumlahsaldo_2210018 += $validated['jmluang'];
            $saldo->save();

            DB::commit();

            return response()->json([
                'message' => 'Data kas masuk berhasil ditambahkan',
                'data' => $kas
            ], 201);

        } catch (\Exception $e) {
            DB::rollBack();
            \Log::error('Create KasMasuk failed:', ['error' => $e->getMessage()]);
            return response()->json([
                'message' => 'Error: ' . $e->getMessage(),
            ], 500);
        }
    }

    public function updateDataKasMasuk(Request $request, $notrans)
    {
        $validated = $request->validate([
            'tgl' => 'required|date',
            'jmluang' => 'required|numeric|min:1',
            'ket' => 'required|string|max:255',
        ]);

        DB::beginTransaction();
        try {
            $user = $request->user();

            $kas = Kas::where('notrans_2210018', $notrans)
                ->where('iduser_2210018', $user->id)
                ->where('jenis_2210018', 'masuk')
                ->firstOrFail();

            $oldAmount = $kas->jumlahuang_2210018;

            $kas->tanggal_2210018 = $validated['tgl'];
            $kas->jumlahuang_2210018 = $validated['jmluang'];
            $kas->keterangan_2210018 = $validated['ket'];
            $kas->save();

            $difference = $validated['jmluang'] - $oldAmount;
            if ($difference != 0) {
                $saldo = SaldoUser2210018::where('iduser_2210018', $user->id)->first();
                if ($saldo) {
                    $saldo->jumlahsaldo_2210018 += $difference;
                    $saldo->save();
                }
            }

            DB::commit();

            return response()->json([
                'message' => 'Data kas masuk berhasil diperbarui',
                'data' => $kas
            ]);

        } catch (\Exception $e) {
            DB::rollBack();
            \Log::error('Update KasMasuk failed:', ['error' => $e->getMessage()]);
            return response()->json(['message' => 'Error: ' . $e->getMessage()], 500);
        }
    }

    public function deleteDataKasMasuk(Request $request, $notrans)
    {
        DB::beginTransaction();
        try {
            $user = $request->user();

            $kas = Kas::where('notrans_2210018', $notrans)
                ->where('iduser_2210018', $user->id)
                ->where('jenis_2210018', 'masuk')
                ->firstOrFail();

            $amount = $kas->jumlahuang_2210018;

            $saldo = SaldoUser2210018::where('iduser_2210018', $user->id)->first();
            if ($saldo) {
                $saldo->jumlahsaldo_2210018 -= $amount;
                $saldo->save();
            }

            $kas->delete();

            DB::commit();

            return response()->json(['message' => 'Data kas masuk berhasil dihapus']);

        } catch (\Exception $e) {
            DB::rollBack();
            \Log::error('Delete KasMasuk failed:', ['error' => $e->getMessage()]);
            return response()->json(['message' => 'Error: ' . $e->getMessage()], 500);
        }
    }

    private function createNoTransaksiKasMasuk($tanggal)
    {
        $random = rand(10000, 99999);
        $tgl = date('dmY', strtotime($tanggal));
        return 'M' . $tgl . $random;
    }

    private function createNoTransaksiKasKeluar($tanggal)
    {
        $random = rand(10000, 99999);
        $tgl = date('dmY', strtotime($tanggal));
        return 'K' . $tgl . $random;
    }
}
```

---

## Checklist Quick Fix

- [ ] 1. Run `tail -f storage/logs/laravel.log` dan copy error message
- [ ] 2. Verify kolom: `SHOW COLUMNS FROM kas_2210018;` dan `SHOW COLUMNS FROM saldouser_2210018;`
- [ ] 3. Test di tinker (copy controller code + ganti user ID)
- [ ] 4. Update controller dengan code di atas (add logging)
- [ ] 5. Test create dari app — lihat error detail di log

## Jika Masih Error

Kirimkan:
1. **Laravel log error message** (lengkap)
2. **Output SHOW COLUMNS** untuk kedua tabel
3. **Apakah Kas record berhasil di-create?** (cek `SELECT * FROM kas_2210018 LIMIT 5`)
