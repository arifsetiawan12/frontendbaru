# FIX: KAS KELUAR/MASUK INSERT ERROR 500

## Error yang Terjadi
```
Status: 500
Message: "Request failed with status 500"
```

## Root Cause
Backend error saat insert kas (create), kemungkinan besar di bagian saldo update.

**Kemungkinan masalah:**
1. **Model SaldoUser2210018 tidak ditemukan** di `app/Models/`
2. **Tabel saldouser_2210018 tidak ada** atau structure mismatch
3. **Field name berbeda** (jumlahsaldo_2210018 vs saldo vs yang lain)

## Solusi

### Step 1: Verifikasi Model SaldoUser2210018

Buat file `app/Models/SaldoUser2210018.php`:

```php
<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SaldoUser2210018 extends Model
{
    protected $table = 'saldouser_2210018';
    protected $primaryKey = 'id';
    public $timestamps = false; // Jika tidak ada created_at/updated_at

    protected $fillable = [
        'iduser_2210018',
        'jumlahsaldo_2210018',
    ];

    protected $casts = [
        'jumlahsaldo_2210018' => 'decimal:2',
    ];
}
```

### Step 2: Verifikasi Tabel Structure

Run di MySQL/PhpMyAdmin:
```sql
SHOW COLUMNS FROM saldouser_2210018;
```

**Expected columns:**
- `id` (int, primary key)
- `iduser_2210018` (bigint unsigned, index)
- `jumlahsaldo_2210018` (decimal)

**Jika belum ada, buat migration:**

```bash
php artisan make:migration create_saldouser_2210018_table
```

File: `database/migrations/YYYY_MM_DD_create_saldouser_2210018_table.php`:

```php
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('saldouser_2210018', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('iduser_2210018')->unique()->index();
            $table->decimal('jumlahsaldo_2210018', 15, 2)->default(0);
            
            // Foreign key (optional)
            $table->foreign('iduser_2210018')
                  ->references('id')
                  ->on('users')
                  ->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('saldouser_2210018');
    }
};
```

Jalankan:
```bash
php artisan migrate
```

### Step 3: Verifikasi Controller Logic

Pastikan di `app/Http/Controllers/KasController.php`:

```php
use App\Models\SaldoUser2210018; // Import di top

public function insertDataKasKeluar(Request $request)
{
    $request->validate([
        'tgl' => 'required|date',
        'jmluang' => 'required|numeric|min:1',
        'ket' => 'required|string|max:255',
    ]);

    DB::beginTransaction();
    try {
        $user = $request->user();
        $noTrans = $this->createNoTransaksiKasKeluar($request->tgl);

        // Create kas record
        $kas = Kas::create([
            'notrans_2210018'    => $noTrans,
            'tanggal_2210018'    => $request->tgl,
            'jumlahuang_2210018' => $request->jmluang,
            'keterangan_2210018' => $request->ket,
            'jenis_2210018'      => 'keluar',
            'iduser_2210018'     => $user->id,
        ]);

        // Update saldo — CRITICAL PART
        try {
            $saldo = SaldoUser2210018::where('iduser_2210018', $user->id)->first();
            
            if (!$saldo) {
                // Create saldo jika belum ada
                $saldo = SaldoUser2210018::create([
                    'iduser_2210018' => $user->id,
                    'jumlahsaldo_2210018' => 0,
                ]);
            }
            
            // Subtract for keluar
            $saldo->jumlahsaldo_2210018 -= $request->jmluang;
            $saldo->save();
        } catch (\Exception $e) {
            DB::rollBack();
            \Log::error('Saldo update error:', ['error' => $e->getMessage()]);
            return response()->json([
                'message' => 'Error updating saldo: ' . $e->getMessage(),
                'error' => class_basename($e),
            ], 500);
        }

        DB::commit();

        return response()->json([
            'message' => 'Data kas keluar berhasil ditambahkan',
            'data' => $kas
        ], 201);

    } catch (\Exception $e) {
        DB::rollBack();
        \Log::error('Insert Kas Keluar error:', ['error' => $e->getMessage()]);
        return response()->json([
            'message' => 'Error: ' . $e->getMessage(),
            'error' => class_basename($e),
            'trace' => env('APP_DEBUG') ? $e->getTrace() : null,
        ], 500);
    }
}

private function createNoTransaksiKasKeluar($tanggal)
{
    $random = rand(10000, 99999);
    $tgl = date('dmY', strtotime($tanggal));
    return 'K' . $tgl . $random;
}
```

### Step 4: Check Laravel Log

Setelah test, lihat error detail:
```bash
tail -f storage/logs/laravel.log
```

Cari entry dengan `Saldo update error` atau `Insert Kas Keluar error`.

## Checklist

- [ ] Model `SaldoUser2210018` ada di `app/Models/`
- [ ] Tabel `saldouser_2210018` ada dengan columns `id`, `iduser_2210018`, `jumlahsaldo_2210018`
- [ ] Controller import `use App\Models\SaldoUser2210018;`
- [ ] Controller punya error handling untuk saldo update (try-catch)
- [ ] Jalankan `php artisan migrate` jika punya migration baru
- [ ] Check `storage/logs/laravel.log` untuk error detail

## Quick Test

```bash
# Cek tabel
php artisan tinker
>>> DB::table('saldouser_2210018')->first();
>>> App\Models\SaldoUser2210018::first();

# Cek routes
php artisan route:list | grep kaskeluar

# Cek logs
tail -f storage/logs/laravel.log
```

## If Still Failing

Kirimkan:
1. Output dari `SHOW COLUMNS FROM saldouser_2210018;`
2. Error message dari `storage/logs/laravel.log`
3. Response body dari Postman/console log frontend

Saya bisa bantu debug lebih lanjut.
