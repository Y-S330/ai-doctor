<?php

namespace Tests\Unit;

use App\Models\Check;
use PHPUnit\Framework\TestCase;

/** Check::columnsFrom picks the short history columns out of a real, saved ML API answer. */
class CheckColumnsTest extends TestCase
{
    public function test_columns_from_a_real_answer(): void
    {
        $answer = json_decode(file_get_contents(__DIR__ . '/../Fixtures/ml_predict.json'), true);

        $columns = Check::columnsFrom($answer, 'en');

        $this->assertSame('en', $columns['lang']);
        $this->assertSame(['painful urination', 'frequent urination', 'suprapubic pain'], $columns['symptoms']);
        $this->assertSame('urinary tract infection', $columns['top_condition']);
        $this->assertSame('medium', $columns['confidence_level']);
        $this->assertSame('see_doctor', $columns['urgency']);
        $this->assertSame($answer['model_version'], $columns['model_version']);
        $this->assertSame($answer, $columns['result']);   // the full answer is kept, to show it again later
    }
}
