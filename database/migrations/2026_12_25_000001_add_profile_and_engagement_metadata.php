<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('media_imports', function (Blueprint $table): void {
            if (! Schema::hasColumn('media_imports', 'profile')) {
                $table->json('profile')->nullable()->after('label');
            }
        });

        Schema::table('media_items', function (Blueprint $table): void {
            if (! Schema::hasColumn('media_items', 'likes_count')) {
                $table->unsignedBigInteger('likes_count')->nullable()->after('published_at');
            }
            if (! Schema::hasColumn('media_items', 'comments_count')) {
                $table->unsignedBigInteger('comments_count')->nullable()->after('likes_count');
            }
        });
    }

    public function down(): void
    {
        Schema::table('media_items', function (Blueprint $table): void {
            foreach (['comments_count', 'likes_count'] as $column) {
                if (Schema::hasColumn('media_items', $column)) {
                    $table->dropColumn($column);
                }
            }
        });

        Schema::table('media_imports', function (Blueprint $table): void {
            if (Schema::hasColumn('media_imports', 'profile')) {
                $table->dropColumn('profile');
            }
        });
    }
};
