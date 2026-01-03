<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Kas extends Model
{
    protected $table = 'kas_2210018';
    protected $primaryKey = 'id';
    public $incrementing = true;
    protected $keyType = 'int';

    protected $fillable = [
        'notrans_2210018',
        'tanggal_2210018',
        'jumlahuang_2210018',
        'keterangan_2210018',
        'jenis_2210018',
        'iduser_2210018',
    ];

    protected $casts = [
        'tanggal_2210018' => 'date',
        'jumlahuang_2210018' => 'decimal:2',
    ];

    public function user()
    {
        return $this->belongsTo(\App\Models\User::class, 'iduser_2210018', 'id');
    }
}
