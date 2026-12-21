import {test,expect} from '@playwright/test';
test('draw, undo, bus editing, save and export',async({page})=>{
 await page.goto('/');await expect(page.locator('.signal-row')).toHaveCount(8);const wave=page.locator('#wave-svg');const box=(await wave.boundingBox())!;
 const before=await wave.innerHTML();await page.mouse.move(box.x+84,box.y+100);await page.mouse.down();await page.mouse.move(box.x+220,box.y+100,{steps:6});await page.mouse.up();await expect(page.locator('#undo')).toBeEnabled();await page.locator('#undo').click();await expect(page.locator('#redo')).toBeEnabled();
 await page.mouse.dblclick(box.x+150,box.y+4*64+32);await expect(page.locator('#edit-dialog')).toBeVisible();await page.locator('#edit-value').fill('PAYLOAD');await page.getByRole('button',{name:'Apply'}).click();await expect(wave.getByText('PAYLOAD')).toBeVisible();
 await page.locator('#add').click();await page.getByRole('button',{name:'Digital',exact:true}).click();await expect(page.locator('.signal-row')).toHaveCount(9);
 const save=page.waitForEvent('download');await page.locator('#save').click();expect((await save).suggestedFilename()).toContain('.timingsketch.json');
 const exportFile=page.waitForEvent('download');await page.locator('#export').click();expect((await exportFile).suggestedFilename()).toBe('timingsketch.svg');
 await page.reload();await expect(page.locator('.signal-row')).toHaveCount(9);
});

