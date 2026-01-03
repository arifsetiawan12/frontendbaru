# Backend Setup untuk Fitur Kas Masuk (Create/Update/Delete)

## Daftar Endpoint yang Dibutuhkan

Frontend mencoba akses endpoint dalam urutan ini. Pastikan MINIMAL SATU dari setiap group working:

### 1. CREATE (POST/PUT)
- `PUT /api/kas-masuk/create` ← **Prioritas tinggi** (server sebelumnya indikasi PUT required)
- `POST /api/kas-masuk`
- `POST /api/kas-masuk/store`
- `PUT /api/kas-masuk`
- `POST /api/kasmasuk`

**Payload yang dikirim:**
```json
{
  "tgl": "2026-01-02",
  "jmluang": 250000,
  "ket": "Joki Skrips"
}
```

**Response yang diharapkan (HTTP 201 atau 200):**
```json
{
  "success": true,
  "message": "Data kas masuk berhasil ditambahkan",
  "data": {
    "id": 1,
    "notrans": "M20260102001",
    "tanggal": "2026-01-02",
    "keterangan": "Joki Skrips",
    "jmluang": 250000,
    "created_at": "2026-01-02T12:00:00Z"
  }
}
```

---

### 2. UPDATE (PUT/PATCH)
- `PUT /api/kas-masuk/{id}` ← **Prioritas tinggi**
- `PATCH /api/kas-masuk/{id}`
- `PUT /api/kas-masuk/update/{id}`
- `PUT /api/kas-masuk/edit/{id}`

**Payload (SAMA seperti CREATE):**
```json
{
  "tgl": "2026-01-03",
  "jmluang": 300000,
  "ket": "Joki Update"
}
```

**Response yang diharapkan (HTTP 200):**
```json
{
  "success": true,
  "message": "Data kas masuk berhasil diperbarui",
  "data": {
    "id": 1,
    "notrans": "M20260102001",
    "tanggal": "2026-01-03",
    "keterangan": "Joki Update",
    "jmluang": 300000,
    "updated_at": "2026-01-03T12:00:00Z"
  }
}
```

---

### 3. DELETE (DELETE)
- `DELETE /api/kas-masuk/{id}`
- `DELETE /api/kas-masuk/delete/{id}`

**Response yang diharapkan (HTTP 200):**
```json
{
  "success": true,
  "message": "Data kas masuk berhasil dihapus"
}
```

---

### 4. FETCH LIST (GET)
- `GET /api/kas-masuk/data`

**Response yang diharapkan (HTTP 200):**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "notrans": "M20260102001",
      "tanggal": "2026-01-02",
      "keterangan": "Joki Skrips",
      "jmluang": 250000,
      "created_at": "2026-01-02T12:00:00Z"
    }
  ]
}
```

---

## Contoh Implementation di Laravel

### 1. Route Definition (`routes/api.php`)

```php
Route::middleware('auth:sanctum')->group(function () {
    // Fetch list
    Route::get('/kas-masuk/data', [KasController::class, 'getData']);
    
    // Create - supports both POST dan PUT
    Route::post('/kas-masuk', [KasController::class, 'store']);
    Route::put('/kas-masuk/create', [KasController::class, 'store']);
    Route::put('/kas-masuk', [KasController::class, 'store']);
    Route::post('/kas-masuk/store', [KasController::class, 'store']);
    
    // Update
    Route::put('/kas-masuk/{id}', [KasController::class, 'update']);
    Route::patch('/kas-masuk/{id}', [KasController::class, 'update']);
    Route::put('/kas-masuk/update/{id}', [KasController::class, 'update']);
    Route::put('/kas-masuk/edit/{id}', [KasController::class, 'update']);
    
    // Delete
    Route::delete('/kas-masuk/{id}', [KasController::class, 'destroy']);
    Route::delete('/kas-masuk/delete/{id}', [KasController::class, 'destroy']);
});
```

### 2. Controller Implementation (`app/Http/Controllers/KasController.php`)

```php
<?php

namespace App\Http\Controllers;

use App\Models\Kas; // atau nama model sesuai DB table
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class KasController extends Controller
{
    // Get list
    public function getData(Request $request)
    {
        $userId = auth()->id();
        
        // Fetch data dengan filter user (jika diperlukan)
        $kasMasuk = Kas::where('iduser', $userId) // atau field yang sesuai
                        ->orderBy('created_at', 'desc')
                        ->get();
        
        return response()->json([
            'success' => true,
            'data' => $kasMasuk,
        ]);
    }
    
    // Create new record
    public function store(Request $request)
    {
        // Validasi input
        $validated = $request->validate([
            'tgl' => 'required|date',
            'jmluang' => 'required|numeric|min:1',
            'ket' => 'required|string',
        ]);
        
        // Insert record
        $kas = Kas::create([
            'iduser' => auth()->id(),
            'tanggal' => $validated['tgl'],
            'jumlahuang' => $validated['jmluang'],
            'keterangan' => $validated['ket'],
            'jenis' => 'masuk',
            'notrans' => 'M' . date('YmdHis'), // Generate nomor transaksi
        ]);
        
        // Update saldo user (jika ada tabel saldouser)
        DB::table('saldouser_2210018')
            ->where('user_id', auth()->id()) // Ganti 'iduser' dengan 'user_id' jika itu nama kolom
            ->increment('saldo', $validated['jmluang']);
        
        return response()->json([
            'success' => true,
            'message' => 'Data kas masuk berhasil ditambahkan',
            'data' => $kas,
        ], 201); // Return HTTP 201 untuk create
    }
    
    // Update existing record
    public function update(Request $request, $id)
    {
        // Validasi input
        $validated = $request->validate([
            'tgl' => 'required|date',
            'jmluang' => 'required|numeric|min:1',
            'ket' => 'required|string',
        ]);
        
        // Find record
        $kas = Kas::findOrFail($id);
        
        // Calculate saldo difference untuk update saldouser
        $oldAmount = $kas->jumlahuang;
        $newAmount = $validated['jmluang'];
        $difference = $newAmount - $oldAmount;
        
        // Update record
        $kas->update([
            'tanggal' => $validated['tgl'],
            'jumlahuang' => $newAmount,
            'keterangan' => $validated['ket'],
        ]);
        
        // Update saldo user jika ada perubahan jumlah
        if ($difference !== 0) {
            DB::table('saldouser_2210018')
                ->where('user_id', auth()->id()) // Ganti 'iduser' dengan 'user_id'
                ->increment('saldo', $difference);
        }
        
        return response()->json([
            'success' => true,
            'message' => 'Data kas masuk berhasil diperbarui',
            'data' => $kas,
        ], 200);
    }
    
    // Delete record
    public function destroy($id)
    {
        $kas = Kas::findOrFail($id);
        
        // Kurangi saldo user sebelum delete
        DB::table('saldouser_2210018')
            ->where('user_id', auth()->id()) // Ganti 'iduser' dengan 'user_id'
            ->decrement('saldo', $kas->jumlahuang);
        
        // Delete record
        $kas->delete();
        
        return response()->json([
            'success' => true,
            'message' => 'Data kas masuk berhasil dihapus',
        ], 200);
    }
}
```

### 3. Model (`app/Models/Kas.php`)

```php
<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Kas extends Model
{
    protected $table = 'kas_2210018'; // Ganti dengan nama tabel yang sesuai
    
    protected $fillable = [
        'iduser',
        'notrans',
        'tanggal',
        'jumlahuang',
        'keterangan',
        'jenis',
    ];
    
    // Jika timestamp tidak ada, disable:
    // public $timestamps = false;
}
```

### 4. Migration (jika belum ada)

```php
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('kas_2210018', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('iduser')->index();
            $table->string('notrans')->unique();
            $table->date('tanggal');
            $table->bigInteger('jumlahuang');
            $table->string('keterangan');
            $table->enum('jenis', ['masuk', 'keluar'])->default('masuk');
            $table->timestamps();
            
            // Foreign key (opsional, jika ada tabel users)
            // $table->foreign('iduser')->references('id')->on('users')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('kas_2210018');
    }
};
```

---

## Penting: Fix Error `iduser` di tabel `saldouser_2210018`

Jika muncul error **"Unknown column 'iduser'"**, cek struktur tabel:

```sql
SHOW COLUMNS FROM `saldouser_2210018`;
```

Jika kolom bukan `iduser` tapi `user_id` atau `id`, ubah di controller:

```php
// Ganti:
DB::table('saldouser_2210018')->where('iduser', auth()->id())

// Menjadi:
DB::table('saldouser_2210018')->where('user_id', auth()->id())
// atau:
DB::table('saldouser_2210018')->where('id', auth()->id())
```

Atau tambahkan kolom via migration:

```php
Schema::table('saldouser_2210018', function (Blueprint $table) {
    if (!Schema::hasColumn('saldouser_2210018', 'iduser')) {
        $table->unsignedBigInteger('iduser')->nullable()->index();
    }
});
```

---

## Checklist Sebelum Test

- [ ] Route terdaftar di `routes/api.php`
- [ ] Controller method `store`, `update`, `destroy` ada
- [ ] Payload validation sesuai field yang dikirim (`tgl`, `jmluang`, `ket`)
- [ ] Response format sesuai (include `data` field dengan record yang dibuat/diupdate)
- [ ] Middleware auth:sanctum terpasang dan user token valid
- [ ] Tabel `kas_*` dan `saldouser_*` punya struktur yang sesuai
- [ ] Field kolom menggunakan nama yang konsisten (`iduser` vs `user_id`)

---

## Debug Tips

1. **Cek routing:**
   ```bash
   php artisan route:list | grep kas
   ```

2. **Cek logs:**
   ```bash
   tail -f storage/logs/laravel.log
   ```

3. **Test endpoint dengan Postman:**
   ```
   PUT http://192.168.1.9:8000/api/kas-masuk/create
   Header: Authorization: Bearer {token}
   Body: { "tgl": "2026-01-02", "jmluang": 250000, "ket": "Test" }
   ```

4. **Log request di controller:**
   ```php
   \Log::info('Create Kas', $request->all());
   ```
