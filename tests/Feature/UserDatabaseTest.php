<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('a user created by its factory is read back from the database', function () {
    $user = User::factory()->create();

    $this->assertDatabaseCount('users', 1);

    $storedUser = User::query()->findOrFail($user->id);

    expect($storedUser->name)->toBe($user->name)
        ->and($storedUser->email)->toBe($user->email);
});
