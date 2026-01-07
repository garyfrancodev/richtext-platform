import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AdapterAngular } from './adapter-angular';

describe('AdapterAngular', () => {
  let component: AdapterAngular;
  let fixture: ComponentFixture<AdapterAngular>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdapterAngular],
    }).compileComponents();

    fixture = TestBed.createComponent(AdapterAngular);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
