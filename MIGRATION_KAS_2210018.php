<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('kas_2210018', function (Blueprint $table) {
            $table->id(); // Primary key: id (auto-increment)
            $table->string('notrans_2210018')->unique(); // Unique, searchable
            $table->date('tanggal_2210018');
            $table->decimal('jumlahuang_2210018', 15, 2);
            $table->string('keterangan_2210018', 255);
            $table->enum('jenis_2210018', ['masuk', 'keluar']);
            $table->unsignedBigInteger('iduser_2210018')->index();
            $table->timestamps();

            // Foreign key to users table
            $table->foreign('iduser_2210018')
                  ->references('id')
                  ->on('users')
                  ->onDelete('cascade');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('kas_2210018');
    }
};
