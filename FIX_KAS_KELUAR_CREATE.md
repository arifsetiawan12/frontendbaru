# FIX: KAS KELUAR CREATE ENDPOINT ERROR

## Error yang Terjadi
```
Status: 200
Message: "No query results for model [App\Models\Kas]"
```

## Root Cause
- Frontend POST ke `/api/kas-keluar/create` dengan method PUT
- Backend route ditemukan (status 200)
- Tapi controller logic mencoba query record yang tidak ada (update operation, bukan create)

## Solusi: Pastikan Endpoint Create Benar

### Option 1: GUNAKAN POST (Recommended)
Endpoint create seharusnya **POST**, bukan PUT.

**Di routes/api.php, ubah:**
```php
// WRONG - PUT untuk create tidak standar
Route::put('/kas-keluar/create', [KasController::class, 'insertDataKasKeluar']);

// CORRECT - gunakan POST
Route::post('/kas-keluar', [KasController::class, 'insertDataKasKeluar']);
Route::post('/kas-keluar/create', [KasController::class, 'insertDataKasKeluar']);
Route::post('/kas-keluar/store', [KasController::class, 'insertDataKasKeluar']);
```

**Di controller KasController:**
```php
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

        $kas = Kas::create([
            'notrans_2210018'    => $noTrans,
            'tanggal_2210018'    => $request->tgl,
            'jumlahuang_2210018' => $request->jmluang,
            'keterangan_2210018' => $request->ket,
            'jenis_2210018'      => 'keluar',
            'iduser_2210018'     => $user->id,
        ]);

        // Update saldo — subtract for keluar
        $saldo = SaldoUser2210018::firstOrCreate(
            ['iduser_2210018' => $user->id],
            ['jumlahsaldo_2210018' => 0]
        );
        $saldo->jumlahsaldo_2210018 -= $request->jmluang;
        $saldo->save();

        DB::commit();

        return response()->json([
            'message' => 'Data kas keluar berhasil ditambahkan',
            'data' => $kas
        ], 201);

    } catch (\Exception $e) {
        DB::rollBack();
        return response()->json([
            'message' => $e->getMessage(),
            'error' => class_basename($e)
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

### Option 2: Jika Ingin PUT untuk Create
Buat endpoint terpisah yang jelas:
```php
// Create dengan PUT
Route::put('/kas-keluar/new', [KasController::class, 'insertDataKasKeluar']);

// Update dengan PUT/{id}
Route::put('/kas-keluar/{id}', [KasController::class, 'updateDataKasKeluar']);
```

## Checklist Perbaikan

- [ ] Pastikan `Model Kas` punya fillable fields semua
  ```php
  protected $fillable = [
      'notrans_2210018',
      'tanggal_2210018',
      'jumlahuang_2210018',
      'keterangan_2210018',
      'jenis_2210018',
      'iduser_2210018',
  ];
  ```

- [ ] Pastikan route create menggunakan method POST (standard RESTful)

- [ ] Test dengan Postman:
  ```
  POST http://192.168.1.9:8000/api/kas-keluar
  Header: Authorization: Bearer {token}
  Body: {
    "tgl": "2026-01-03",
    "jmluang": 250000,
    "ket": "Belanja Alat"
  }
  ```

- [ ] Pastikan response format:
  ```json
  {
    "message": "Data kas keluar berhasil ditambahkan",
    "data": {
      "id": 1,
      "notrans_2210018": "K03012640123",
      "tanggal_2210018": "2026-01-03",
      "jumlahuang_2210018": 250000,
      "keterangan_2210018": "Belanja Alat",
      "jenis_2210018": "keluar",
      "iduser_2210018": 10,
      "created_at": "2026-01-03T10:00:00Z",
      "updated_at": "2026-01-03T10:00:00Z"
    }
  }
  ```

- [ ] Verifikasi routes dengan:
  ```bash
  php artisan route:list | grep kas-keluar
  ```

## Langkah Implementasi

1. Edit `app/Http/Controllers/KasController.php` — pastikan `insertDataKasKeluar` benar
2. Edit `routes/api.php` — ubah PUT create ke POST
3. Jalankan `php artisan route:list | grep kas-keluar` untuk verifikasi
4. Test create dari Postman atau app
5. Cek `storage/logs/laravel.log` jika ada error

## Debug Tips

Jika masih error, tambahkan di controller:
```php
\Log::info('Kas Keluar Create:', [
    'user_id' => $request->user()->id,
    'payload' => $request->all(),
]);
```

Lalu lihat:
```bash
tail -f storage/logs/laravel.log
```
